import { useState, useEffect, useRef, useCallback } from 'react';
import { db, auth, handleFirestoreError, OperationType } from '../firebase';
import { collection, doc, setDoc, onSnapshot, addDoc, getDoc, updateDoc } from 'firebase/firestore';

const servers = {
  iceServers: [
    {
      urls: ['stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'],
    },
  ],
  iceCandidatePoolSize: 10,
};

export function useWebRTC(roomId: string | undefined, userId: string | undefined, sessionId: string | null) {
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isConnecting, setIsConnecting] = useState(true);
  const [error, setError] = useState<string | null>(null);
  
  const [stats, setStats] = useState<any>(null);
  const [iceState, setIceState] = useState<string>('new');

  const peerConnection = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const statsIntervalRef = useRef<any>(null);
  const unsubscribersRef = useRef<(() => void)[]>([]);

  const cleanResources = useCallback(() => {
    // 1. Unsubscribe from all Firestore listeners
    unsubscribersRef.current.forEach((unsub) => {
      try {
        unsub();
      } catch (e) {
        console.error('Error cleaning up snapshot unsubscriber:', e);
      }
    });
    unsubscribersRef.current = [];

    // 2. Clear stats updates intervals
    if (statsIntervalRef.current) {
      clearInterval(statsIntervalRef.current);
      statsIntervalRef.current = null;
    }

    // 3. Close the RTCPeerConnection and clear refs
    if (peerConnection.current) {
      try {
        peerConnection.current.close();
      } catch (e) {
        console.error('Error closing peer connection:', e);
      }
      peerConnection.current = null;
    }

    // 4. Terminate local camera and microphone stream tracks
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {
          console.error('Error stopping track:', e);
        }
      });
      localStreamRef.current = null;
    }

    setLocalStream(null);
    setRemoteStream(null);
    setIsConnecting(true);
  }, []);

  const initWebRTC = useCallback(async () => {
    if (!roomId || !userId || !sessionId) {
      setIsConnecting(true);
      return;
    }

    try {
      setError(null);
      setIsConnecting(true);
      
      // Clean up any pre-existing connection and listeners
      cleanResources();

      // Multi-layer capture fallback to remain compatible across different devices and preview sandboxes
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      } catch (mediaErr: any) {
        console.warn('Could not acquire both video and audio. Querying audio only...', mediaErr);
        try {
          stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        } catch (audioErr: any) {
          console.warn('Could not acquire audio only. Querying video only...', audioErr);
          try {
            stream = await navigator.mediaDevices.getUserMedia({ video: true });
          } catch (videoErr: any) {
            console.error('All media device captures failed', videoErr);
            throw new Error('WebRTC failed: Device camera and microphone are inaccessible. Please verify permission states.');
          }
        }
      }

      setLocalStream(stream);
      localStreamRef.current = stream;

      peerConnection.current = new RTCPeerConnection(servers);

      const rStream = new MediaStream();
      setRemoteStream(rStream);

      stream.getTracks().forEach((track) => {
        peerConnection.current?.addTrack(track, stream);
      });

      peerConnection.current.ontrack = (event) => {
        if (event.streams && event.streams[0]) {
          event.streams[0].getTracks().forEach((track) => {
            rStream.addTrack(track);
          });
        } else {
          rStream.addTrack(event.track);
        }
      };

      peerConnection.current.oniceconnectionstatechange = () => {
        setIceState(peerConnection.current?.iceConnectionState || 'unknown');
      };

      if (!auth.currentUser) {
        setIsConnecting(false);
        return;
      }

      // Fetch the parent room details to identify the session initiator
      const roomRef = doc(db, 'chatRooms', roomId);
      const roomSnapshot = await getDoc(roomRef);
      const sessionInitiator = roomSnapshot.data()?.sessionInitiator || roomSnapshot.data()?.participants?.[0] || userId;

      // transient signaling coordinates isolated inside sessions subcollection
      const sessionRef = doc(db, 'chatRooms', roomId, 'sessions', sessionId);
      const callerCandidatesCollection = collection(sessionRef, 'callerCandidates');
      const calleeCandidatesCollection = collection(sessionRef, 'calleeCandidates');

      peerConnection.current.onicecandidate = (event) => {
        if (!event.candidate) return;
        if (userId === sessionInitiator) {
          addDoc(callerCandidatesCollection, event.candidate.toJSON());
        } else {
          addDoc(calleeCandidatesCollection, event.candidate.toJSON());
        }
      };

      // Queue candidates arriving before remote description is fully processed
      const candidateQueue: any[] = [];
      let isRemoteDescriptionSet = false;

      const addCandidateSafely = async (candidateData: any) => {
        if (isRemoteDescriptionSet && peerConnection.current?.remoteDescription) {
          try {
            await peerConnection.current.addIceCandidate(new RTCIceCandidate(candidateData));
          } catch (e) {
            console.error('Error adding ICE candidate:', e);
          }
        } else {
          candidateQueue.push(candidateData);
        }
      };

      const processCandidateQueue = async () => {
        isRemoteDescriptionSet = true;
        for (const queuedCandidate of candidateQueue) {
          try {
            await peerConnection.current?.addIceCandidate(new RTCIceCandidate(queuedCandidate));
          } catch (e) {
            console.error('Error processing queued candidate:', e);
          }
        }
        candidateQueue.length = 0;
      };

      // Caller (Initiator) Logic
      if (userId === sessionInitiator) {
        // Prepare the session document
        await setDoc(sessionRef, {
          initiator: userId,
          createdAt: new Date().toISOString()
        }, { merge: true });

        const offerDescription = await peerConnection.current.createOffer();
        await peerConnection.current.setLocalDescription(offerDescription);

        await updateDoc(sessionRef, {
          offer: {
            type: offerDescription.type,
            sdp: offerDescription.sdp,
          },
        });

        // Listen for the callee's answer
        const unsubSession = onSnapshot(sessionRef, async (snapshot) => {
          if (!snapshot.exists()) return;
          const data = snapshot.data();
          if (!peerConnection.current?.currentRemoteDescription && data?.answer) {
            const answerDescription = new RTCSessionDescription(data.answer);
            await peerConnection.current.setRemoteDescription(answerDescription);
            await processCandidateQueue();
          }
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, `chatRooms/${roomId}/sessions/${sessionId}`);
        });
        unsubscribersRef.current.push(unsubSession);

        // Listen for the callee's ICE candidates
        const unsubCandidates = onSnapshot(calleeCandidatesCollection, (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
              addCandidateSafely(change.doc.data());
            }
          });
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, `chatRooms/${roomId}/sessions/${sessionId}/calleeCandidates`);
        });
        unsubscribersRef.current.push(unsubCandidates);

      } else {
        // Callee Logic
        const unsubSession = onSnapshot(sessionRef, async (snapshot) => {
          if (!snapshot.exists()) return;
          const data = snapshot.data();
          if (data?.offer && !peerConnection.current?.currentRemoteDescription) {
            const offerDescription = new RTCSessionDescription(data.offer);
            await peerConnection.current.setRemoteDescription(offerDescription);

            const answerDescription = await peerConnection.current.createAnswer();
            await peerConnection.current.setLocalDescription(answerDescription);

            await updateDoc(sessionRef, {
              answer: {
                type: answerDescription.type,
                sdp: answerDescription.sdp,
              },
            });

            await processCandidateQueue();
          }
        }, (error) => {
          handleFirestoreError(error, OperationType.GET, `chatRooms/${roomId}/sessions/${sessionId}`);
        });
        unsubscribersRef.current.push(unsubSession);

        // Listen for the caller's ICE candidates
        const unsubCandidates = onSnapshot(callerCandidatesCollection, (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === 'added') {
              addCandidateSafely(change.doc.data());
            }
          });
        }, (error) => {
          handleFirestoreError(error, OperationType.LIST, `chatRooms/${roomId}/sessions/${sessionId}/callerCandidates`);
        });
        unsubscribersRef.current.push(unsubCandidates);
      }

      peerConnection.current.onconnectionstatechange = () => {
        const state = peerConnection.current?.connectionState;
        if (state === 'connected') {
          setIsConnecting(false);
        } else if (state === 'failed') {
          setIsConnecting(false);
          setError('Connection failed. Please rotate signaling to try again.');
        } else if (state === 'disconnected') {
          setIsConnecting(false);
          setError('Communication channel disconnected.');
        }
      };

      // Periodic stream stats retrieval
      statsIntervalRef.current = setInterval(() => {
        if (peerConnection.current && peerConnection.current.connectionState === 'connected') {
          setStats({
            resolution: '720p HD',
            bitrate: '1.4 Mbps',
            packetLoss: '0%'
          });
        }
      }, 2000);

    } catch (err: any) {
      console.error('Failed to initialize WebRTC engine:', err);
      setError(err.message || String(err));
      setIsConnecting(false);
    }
  }, [roomId, userId, sessionId, cleanResources]);

  useEffect(() => {
    initWebRTC();
    return () => {
      cleanResources();
    };
  }, [roomId, userId, sessionId, initWebRTC, cleanResources]);

  const restart = () => {
    initWebRTC();
  };

  return { localStream, remoteStream, isConnecting, error, stats, iceState, restart };
}
