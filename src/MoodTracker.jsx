import React, { useRef, useEffect, useState } from 'react';
import Webcam from 'react-webcam';
import * as faceapi from '@vladmandic/face-api';

const EMOTION_MAP = {
  happy: { label: '행복함 😁', color: 'bg-yellow-400', phrase: '오늘 무슨 좋은 일 있으신가요? 표정이 너무 밝아요!' },
  sad: { label: '슬픔 😢', color: 'bg-blue-400', phrase: '잠시 쉬어가는 것도 방법이에요. 위로가 필요해 보이네요.' },
  angry: { label: '분노 😡', color: 'bg-red-500', phrase: '워워~ 진정하세요! 오늘 누가 열받게 했나요?' },
  surprised: { label: '놀람 🙀', color: 'bg-orange-400', phrase: '헉! 방금 무슨 일 있었나요? 눈이 똥그래졌어요!' },
  disgusted: { label: '역겨움 🤢', color: 'bg-green-500', phrase: '으엑... 방금 이상한 냄새라도 맡으셨나요?' },
  fearful: { label: '공포 😱', color: 'bg-purple-500', phrase: '무서워하지 마세요! 숨 크게 한 번 깊게 들이마시고요.' },
  neutral: { label: '평온함 😐', color: 'bg-gray-400', phrase: '감정 기복 없이 매우 평온한 단전호흡 상태입니다.' }
};

function MoodTracker() {
  const webcamRef = useRef(null);
  const [modelsLoaded, setModelsLoaded] = useState(false);
  const [expressions, setExpressions] = useState(null);
  const [dominantEmotion, setDominantEmotion] = useState('neutral');
  const [capturedImage, setCapturedImage] = useState(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  // 모델 로딩
  useEffect(() => {
    const loadModels = async () => {
      const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/face-api/model/';
      try {
        await Promise.all([
          faceapi.nets.tinyFaceDetector.loadFromUri(MODEL_URL),
          faceapi.nets.faceExpressionNet.loadFromUri(MODEL_URL)
        ]);
        setModelsLoaded(true);
      } catch (err) {
        console.error("Failed to load models:", err);
      }
    };
    loadModels();
  }, []);

  const captureAndAnalyze = async () => {
    if (!webcamRef.current || !webcamRef.current.video) return;
    
    setIsAnalyzing(true);
    
    // 1. 촬영 이미지 캡처
    const imageSrc = webcamRef.current.getScreenshot();
    
    // 2. 비디오 프레임으로 표정 분석
    const video = webcamRef.current.video;
    const detections = await faceapi.detectSingleFace(video, new faceapi.TinyFaceDetectorOptions()).withFaceExpressions();
    
    if (detections) {
      setExpressions(detections.expressions);
      const dominant = Object.keys(detections.expressions).reduce((a, b) => 
        detections.expressions[a] > detections.expressions[b] ? a : b
      );
      setDominantEmotion(dominant);
      setCapturedImage(imageSrc);
    } else {
      alert("얼굴을 제대로 인식하지 못했어요! 밝은 곳에서 정면을 응시해 주세요.");
    }
    
    setIsAnalyzing(false);
  };

  const resetCapture = () => {
    setCapturedImage(null);
    setExpressions(null);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col items-center py-10 px-4 font-sans">
      <h1 className="font-jua text-5xl md:text-6xl text-transparent bg-clip-text bg-gradient-to-r from-pink-500 to-violet-500 mb-2 drop-shadow-lg text-center">
        AI 기분 사진관
      </h1>
      <p className="text-slate-400 mb-8 max-w-md text-center">
        당신의 지금 표정을 촬영하시면 AI가 마음속 진짜 감정을 %로 투명하게 분석해 드립니다! 📸
      </p>

      <div className="w-full max-w-4xl flex flex-col md:flex-row gap-8 items-start justify-center">
        {/* 카메라 피드 및 결과화면 */}
        <div className="w-full md:w-1/2 flex flex-col items-center">
          <div className="relative w-full aspect-video rounded-3xl overflow-hidden border-4 border-slate-700 shadow-2xl shadow-indigo-500/20 bg-black group">
            {!modelsLoaded ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-slate-800 z-10">
                <div className="w-12 h-12 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mb-4"></div>
                <p className="text-sm font-bold animate-pulse">AI 두뇌 모델을 불러오는 중...</p>
              </div>
            ) : null}

            {capturedImage ? (
              <img src={capturedImage} alt="Captured face" className="absolute inset-0 w-full h-full object-cover" />
            ) : (
              <Webcam
                ref={webcamRef}
                audio={false}
                mirrored={true}
                screenshotFormat="image/jpeg"
                className="absolute inset-0 w-full h-full object-cover"
                videoConstraints={{ facingMode: "user" }}
              />
            )}
            
            {/* 오버레이 효과 */}
            <div className={`absolute inset-0 border-2 border-white/10 rounded-3xl pointer-events-none transition-all ${isAnalyzing ? 'bg-white/20' : ''}`}></div>
            
            {/* 촬영 프레임 가이드 (캡처 안했을 때만 보임) */}
            {!capturedImage && modelsLoaded && (
               <div className="absolute inset-x-8 inset-y-6 border-2 border-dashed border-white/30 rounded-2xl pointer-events-none"></div>
            )}
          </div>
          
          {/* 하단 버튼 및 한 줄 평 */}
          <div className="w-full mt-6 flex flex-col items-center gap-4">
            {!capturedImage ? (
              <button 
                onClick={captureAndAnalyze}
                disabled={!modelsLoaded || isAnalyzing}
                className="w-full bg-gradient-to-r from-pink-500 to-violet-500 hover:from-pink-400 hover:to-violet-400 text-white font-bold py-4 px-8 rounded-2xl shadow-lg shadow-pink-500/30 transform transition-all active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed text-lg"
              >
                {isAnalyzing ? "분석 중..." : "📸 찰칵! 내 기분 분석하기"}
              </button>
            ) : (
              <button 
                onClick={resetCapture}
                className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold py-4 px-8 rounded-2xl shadow-lg transform transition-all active:scale-95 text-lg"
              >
                ↻ 다시 촬영하기
              </button>
            )}

            {capturedImage && expressions && (
              <div className="w-full bg-slate-800/80 backdrop-blur-md border border-slate-700 p-6 rounded-2xl shadow-xl text-center animate-in fade-in slide-in-from-bottom-4 duration-500">
                <span className="block text-sm text-indigo-400 font-bold mb-2 tracking-widest uppercase">AI 한 줄 평</span>
                <p className="text-xl md:text-2xl font-bold text-white break-keep">
                  {EMOTION_MAP[dominantEmotion]?.phrase}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* 대시보드 */}
        <div className="w-full md:w-1/2 bg-slate-800/50 backdrop-blur border border-slate-700 rounded-3xl p-6 shadow-2xl h-full">
          <h2 className="text-2xl font-bold mb-6 text-white border-b border-slate-700 pb-4">감정 스캐너 결과</h2>
          
          {!expressions ? (
            <div className="h-64 flex items-center justify-center text-slate-500 italic flex-col gap-2">
              <span className="text-4xl text-slate-600 mb-2">📊</span>
              왼쪽의 촬영 버튼을 눌러주세요
            </div>
          ) : (
            <div className="space-y-4 animate-in fade-in slide-in-from-right-4 duration-700">
              {/* 지배적 감정 강조 */}
              <div className="mb-6 flex items-center justify-center">
                <div className="text-6xl animate-bounce mt-2">
                  {EMOTION_MAP[dominantEmotion]?.label.split(' ')[1]}
                </div>
              </div>

              {Object.keys(EMOTION_MAP).map((emotionKey) => {
                const probability = expressions[emotionKey] || 0;
                const percentage = Math.round(probability * 100);
                const info = EMOTION_MAP[emotionKey];
                const isDominant = emotionKey === dominantEmotion;
                
                return (
                  <div key={emotionKey} className={`transition-opacity duration-300 ${isDominant ? 'opacity-100' : 'opacity-60 hover:opacity-100'}`}>
                    <div className="flex justify-between items-end mb-1">
                      <span className={`font-bold ${isDominant ? 'text-white text-lg' : 'text-slate-300 text-sm'}`}>
                        {info.label.split(' ')[0]}
                      </span>
                      <span className={`font-mono ${isDominant ? 'text-indigo-400 font-bold text-lg' : 'text-slate-400'}`}>
                        {percentage}%
                      </span>
                    </div>
                    {/* 프로그레스 바 백그라운드 */}
                    <div className="w-full bg-slate-700 rounded-full h-3 lg:h-4 overflow-hidden shadow-inner">
                      {/* 프로그레스 바 차오름 */}
                      <div 
                        className={`h-full rounded-full ${info.color} transition-all duration-1000 ease-out`}
                        style={{ width: `${percentage}%` }}
                      ></div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default MoodTracker;
