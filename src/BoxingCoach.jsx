import React, { useRef, useEffect, useState } from 'react';
import Webcam from 'react-webcam';
import * as PoseLib from '@mediapipe/pose';
const { Pose, POSE_CONNECTIONS } = PoseLib;
import * as CamLib from '@mediapipe/camera_utils';
const { Camera } = CamLib;
import * as DrawingUtils from '@mediapipe/drawing_utils';
const { drawConnectors, drawLandmarks } = DrawingUtils;

function BoxingCoach() {
  const webcamRef = useRef(null);
  const canvasRef = useRef(null);
  const [feedback, setFeedback] = useState("카메라 앞에서 전신 스탠스를 잡아주세요.");
  const [stanceStatus, setStanceStatus] = useState("");

  // 1. 각도 계산 함수 (세 점 사이의 각도)
  const calculateAngle = (a, b, c) => {
    const radians = Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(a.y - b.y, a.x - b.x);
    let angle = Math.abs((radians * 180.0) / Math.PI);
    if (angle > 180.0) angle = 360 - angle;
    return angle;
  };

  // 2. 거리 계산 함수 (두 점 사이의 거리)
  const calculateDistance = (a, b) => {
    return Math.sqrt(Math.pow(a.x - b.x, 2) + Math.pow(a.y - b.y, 2));
  };

  useEffect(() => {
    const pose = new Pose({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`,
    });

    pose.setOptions({
      modelComplexity: 1, // 전신 추적이므로 1 또는 2 권장
      smoothLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5,
    });

    pose.onResults((results) => {
      if (!webcamRef.current || !webcamRef.current.video) return;

      const videoWidth = webcamRef.current.video.videoWidth;
      const videoHeight = webcamRef.current.video.videoHeight;

      canvasRef.current.width = videoWidth;
      canvasRef.current.height = videoHeight;
      const ctx = canvasRef.current.getContext('2d');
      
      ctx.save();
      ctx.clearRect(0, 0, videoWidth, videoHeight);

      if (results.poseLandmarks) {
        // 뼈대 그리기
        drawConnectors(ctx, results.poseLandmarks, POSE_CONNECTIONS, { color: '#00FF00', lineWidth: 2 });
        drawLandmarks(ctx, results.poseLandmarks, { color: '#FF0000', lineWidth: 1, radius: 2 });

        const lm = results.poseLandmarks;
        
        // 주요 관절 포인트 매핑
        const lShoulder = lm[11], rShoulder = lm[12];
        const lElbow = lm[13], rElbow = lm[14];
        const lWrist = lm[15], rWrist = lm[16];
        const lHip = lm[23], rHip = lm[24];
        const lKnee = lm[25], rKnee = lm[26];
        const lAnkle = lm[27], rAnkle = lm[28];

        // --------------------------------------------------
        // [A] 하체 스탠스 및 밸런스 체크
        // --------------------------------------------------
        const shoulderWidth = calculateDistance(lShoulder, rShoulder);
        const stanceWidth = calculateDistance(lAnkle, rAnkle);
        const lKneeAngle = calculateAngle(lHip, lKnee, lAnkle);
        const rKneeAngle = calculateAngle(rHip, rKnee, rAnkle);

        let stanceMsg = "";
        let isStanceGood = false;

        // 보폭 체크: 어깨너비보다 살짝 넓은지 (약 1.2배 ~ 2.0배)
        if (stanceWidth < shoulderWidth * 1.0) {
          stanceMsg = "보폭이 너무 좁습니다. 발을 더 벌리세요.";
        } else if (stanceWidth > shoulderWidth * 2.5) {
          stanceMsg = "보폭이 너무 넓습니다. 밸런스가 무너집니다.";
        } 
        // 무릎 굽힘 체크: 꼿꼿하게 서 있지 않고 살짝 굽혔는지 (140도 ~ 170도 사이)
        else if (lKneeAngle > 175 || rKneeAngle > 175) {
          stanceMsg = "무릎을 살짝 굽혀 중심을 낮추세요.";
        } else {
          stanceMsg = "안정적인 스탠스입니다! 🥊";
          isStanceGood = true;
        }
        setStanceStatus(stanceMsg);

        // --------------------------------------------------
        // [B] 펀치 및 전신 동작 평가 로직 (오른손 기준 예시)
        // --------------------------------------------------
        // 오른손이 몸 앞으로 빠르게 나갔는지 확인 (펀치 발생 감지)
        const isPunching = rWrist.z < rShoulder.z - 0.2; // Z축(깊이)를 활용해 팔을 뻗었는지 감지

        if (isPunching) {
          const punchElbowAngle = calculateAngle(rShoulder, rElbow, rWrist);
          const rHipZ = rHip.z; 
          const lHipZ = lHip.z;
          
          // 골반 회전율 (오른손 펀치 시 오른쪽 골반이 앞으로 들어갔는지)
          const isHipRotated = rHipZ < lHipZ;

          // 반대손(왼손) 가드 유지 확인 (왼손목이 왼쪽 어깨보다 높이 있는지)
          const isGuardUp = lWrist.y < lShoulder.y;

          // 1. 원투(Cross) 판별: 팔꿈치가 150도 이상 펴졌을 때
          if (punchElbowAngle > 150) {
            if (!isGuardUp) setFeedback("원투: 왼손 가드가 내려갔습니다! 턱을 보호하세요.");
            else if (!isHipRotated) setFeedback("원투: 골반을 함께 회전시켜 체중을 실으세요!");
            else setFeedback("🔥 완벽한 원투 스트레이트! 전신 밸런스 훌륭함");
          }
          // 2. 훅(Hook) 판별: 팔꿈치 각도가 70~110도 사이를 유지하며 타격
          else if (punchElbowAngle > 70 && punchElbowAngle < 110) {
            // 훅은 팔(손목과 팔꿈치)이 지면과 평행해야 함 (Y좌표가 비슷해야 함)
            const isHorizontal = Math.abs(rWrist.y - rElbow.y) < 0.05;
            
            if (!isHorizontal) setFeedback("훅: 팔꿈치가 쳐졌습니다. 팔을 수평으로 올리세요.");
            else if (!isHipRotated) setFeedback("훅: 허리 회전이 부족합니다!");
            else setFeedback("💥 강력하고 완벽한 훅!");
          }
        } else {
          if (isStanceGood) setFeedback("펀치를 날려보세요!");
        }

        // 화면 텍스트 오버레이 그리기 (분석 수치)
        ctx.font = '20px Arial';
        ctx.fillStyle = 'yellow';
        ctx.fillText(`오른팔 각도: ${Math.round(calculateAngle(rShoulder, rElbow, rWrist))}°`, 20, 40);
        ctx.fillText(`무릎 굽힘: ${Math.round((lKneeAngle + rKneeAngle)/2)}°`, 20, 70);
      }
      ctx.restore();
    });

    if (webcamRef.current && webcamRef.current.video) {
      const camera = new Camera(webcamRef.current.video, {
        onFrame: async () => {
          if (webcamRef.current && webcamRef.current.video) {
               await pose.send({ image: webcamRef.current.video });
          }
        },
        width: 1280, // 전신을 담기 위해 해상도를 넓게 설정
        height: 720,
      });
      camera.start();
    }
  }, []);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', backgroundColor: '#121212', color: 'white', minHeight: '100vh', padding: '20px', fontFamily: 'sans-serif' }}>
      <h1>🤖 전신 AI 복싱 코치</h1>
      
      {/* 상태 피드백 패널 */}
      <div style={{ backgroundColor: '#222', padding: '15px', borderRadius: '10px', width: '80%', maxWidth: '800px', marginBottom: '20px', textAlign: 'center', border: '2px solid #333' }}>
        <h2 style={{ color: '#00FF00', margin: '5px 0' }}>{feedback}</h2>
        <h3 style={{ color: '#FFAA00', margin: '5px 0' }}>스탠스 체크: {stanceStatus}</h3>
      </div>

      <div style={{ position: 'relative', width: '800px', height: '450px', border: '4px solid #444', borderRadius: '10px', overflow: 'hidden', boxShadow: '0 10px 30px rgba(0,0,0,0.5)' }}>
        {/* 실제 웹캠 영상 */}
        <Webcam
          ref={webcamRef}
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover', transform: 'scaleX(-1)' }}
          mirrored={true} 
        />
        {/* 뼈대와 오버레이가 그려질 캔버스 */}
        <canvas
          ref={canvasRef}
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', zIndex: 2, transform: 'scaleX(-1)' }}
        ></canvas>
      </div>
    </div>
  );
}

export default BoxingCoach;
