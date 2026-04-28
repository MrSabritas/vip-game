"use client";

import React, { useState, useEffect, useRef, useCallback } from "react";
import Moveable from "react-moveable";
import { ShieldAlert, Play, RotateCcw } from "lucide-react";

interface Obstacle {
  id: number;
  x: number;
  y: number;
  width: number;
  height: number;
  speedX: number;
  speedY: number;
}

export default function Game() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isGameOver, setIsGameOver] = useState(false);
  const [timeLeft, setTimeLeft] = useState(30);
  const [score, setScore] = useState(0); // number of collisions
  const [isInvulnerable, setIsInvulnerable] = useState(false);
  const [obstacles, setObstacles] = useState<Obstacle[]>([]);

  const targetRef = useRef<HTMLDivElement>(null);
  const obstaclesRef = useRef<Obstacle[]>([]);
  const frameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  
  // Update ref when state changes so animation loop has fresh data
  useEffect(() => {
    obstaclesRef.current = obstacles;
  }, [obstacles]);

  // Audio for collision
  const playCollisionSound = useCallback(() => {
    const context = new (window.AudioContext || (window as any).webkitAudioContext)();
    const oscillator = context.createOscillator();
    const gainNode = context.createGain();

    oscillator.type = 'sawtooth';
    oscillator.frequency.setValueAtTime(150, context.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(40, context.currentTime + 0.2);

    gainNode.gain.setValueAtTime(0.5, context.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.01, context.currentTime + 0.2);

    oscillator.connect(gainNode);
    gainNode.connect(context.destination);

    oscillator.start();
    oscillator.stop(context.currentTime + 0.2);
  }, []);

  const startGame = () => {
    setIsPlaying(true);
    setIsGameOver(false);
    setTimeLeft(30);
    setScore(0);
    setIsInvulnerable(false);
    
    // Initial position for VIP
    if (targetRef.current) {
      targetRef.current.style.transform = `translate(0px, 0px)`;
    }

    // Generate random moving obstacles
    const newObstacles: Obstacle[] = Array.from({ length: 5 }).map((_, i) => ({
      id: i,
      x: Math.random() * (window.innerWidth - 100),
      y: Math.random() * (window.innerHeight - 100),
      width: 60,
      height: 60,
      speedX: (Math.random() - 0.5) * 4,
      speedY: (Math.random() - 0.5) * 4,
    }));
    setObstacles(newObstacles);
    lastTimeRef.current = performance.now();
  };

  // Game Loop for moving obstacles and collision detection
  const gameLoop = useCallback((time: number) => {
    if (!isPlaying || isGameOver) return;

    // Move obstacles
    const newObstacles = obstaclesRef.current.map((obs) => {
      let nx = obs.x + obs.speedX;
      let ny = obs.y + obs.speedY;

      // Bounce off walls
      if (nx <= 0 || nx + obs.width >= window.innerWidth) obs.speedX *= -1;
      if (ny <= 0 || ny + obs.height >= window.innerHeight) obs.speedY *= -1;

      return { ...obs, x: Math.max(0, Math.min(nx, window.innerWidth - obs.width)), y: Math.max(0, Math.min(ny, window.innerHeight - obs.height)) };
    });
    setObstacles(newObstacles);

    // Collision detection
    if (targetRef.current && !isInvulnerable) {
      const vipRect = targetRef.current.getBoundingClientRect();
      
      let collided = false;
      for (const obs of newObstacles) {
        if (
          vipRect.left < obs.x + obs.width &&
          vipRect.left + vipRect.width > obs.x &&
          vipRect.top < obs.y + obs.height &&
          vipRect.top + vipRect.height > obs.y
        ) {
          collided = true;
          break;
        }
      }

      if (collided) {
        setScore((s) => s + 1);
        setIsInvulnerable(true);
        playCollisionSound();
        
        // Remove invulnerability after 1.5 seconds
        setTimeout(() => {
          setIsInvulnerable(false);
        }, 1500);
      }
    }

    frameRef.current = requestAnimationFrame(gameLoop);
  }, [isPlaying, isGameOver, isInvulnerable, playCollisionSound]);

  useEffect(() => {
    if (isPlaying && !isGameOver) {
      frameRef.current = requestAnimationFrame(gameLoop);
    }
    return () => cancelAnimationFrame(frameRef.current);
  }, [isPlaying, isGameOver, gameLoop]);

  // Timer
  useEffect(() => {
    if (isPlaying && !isGameOver && timeLeft > 0) {
      const timer = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setIsGameOver(true);
            setIsPlaying(false);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
      return () => clearInterval(timer);
    }
  }, [isPlaying, isGameOver, timeLeft]);

  return (
    <div className="relative w-full h-screen overflow-hidden z-10">
      {/* UI HUD */}
      <div className="absolute top-6 left-6 right-6 flex justify-between items-center z-50 pointer-events-none">
        <div className="bg-white/10 backdrop-blur-md border border-white/20 p-4 rounded-2xl shadow-xl flex gap-6 text-white font-bold text-xl">
          <div className="flex flex-col items-center">
            <span className="text-sm text-indigo-200 uppercase tracking-wider">Tiempo</span>
            <span className={`text-3xl ${timeLeft <= 10 ? 'text-red-400 animate-pulse' : ''}`}>
              {timeLeft}s
            </span>
          </div>
          <div className="w-px h-12 bg-white/20"></div>
          <div className="flex flex-col items-center">
            <span className="text-sm text-indigo-200 uppercase tracking-wider">Colisiones</span>
            <span className="text-3xl text-rose-400">{score}</span>
          </div>
        </div>
      </div>

      {/* Start / Game Over Screen */}
      {(!isPlaying || isGameOver) && (
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm z-50 flex flex-col items-center justify-center text-white">
          <div className="bg-slate-900/80 border border-indigo-500/30 p-10 rounded-3xl shadow-2xl flex flex-col items-center text-center max-w-md w-full">
            <h1 className="text-5xl font-extrabold mb-4 bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">
              {isGameOver ? "¡Tiempo Terminado!" : "Caja VIP"}
            </h1>
            
            {isGameOver && (
              <div className="mb-8 flex flex-col items-center gap-2">
                <span className="text-2xl text-slate-300">Puntuación final</span>
                <span className="text-6xl font-black text-rose-500">{score}</span>
                <span className="text-sm text-slate-400 uppercase tracking-widest mt-2">Colisiones</span>
              </div>
            )}

            {!isGameOver && (
              <p className="text-slate-300 mb-8 text-lg">
                Arrastra la caja dorada y evita tocar los meteoritos rojos. ¡Sobrevive 30 segundos con las menos colisiones posibles!
              </p>
            )}

            <button
              onClick={startGame}
              className="group relative px-8 py-4 bg-indigo-600 hover:bg-indigo-500 transition-all rounded-xl font-bold text-xl flex items-center gap-3 overflow-hidden"
            >
              <div className="absolute inset-0 w-full h-full bg-white/20 scale-x-0 group-hover:scale-x-100 transition-transform origin-left"></div>
              {isGameOver ? <RotateCcw className="w-6 h-6" /> : <Play className="w-6 h-6" />}
              <span>{isGameOver ? "Jugar de Nuevo" : "Comenzar Juego"}</span>
            </button>
          </div>
        </div>
      )}

      {/* Play Area */}
      {isPlaying && (
        <div className="absolute inset-0 w-full h-full overflow-hidden">
          {/* Obstacles */}
          {obstacles.map((obs) => (
            <div
              key={obs.id}
              className="absolute bg-gradient-to-br from-rose-500 to-red-700 rounded-full shadow-[0_0_20px_rgba(244,63,94,0.6)]"
              style={{
                left: obs.x,
                top: obs.y,
                width: obs.width,
                height: obs.height,
              }}
            >
              {/* Inner glow for asteroid look */}
              <div className="w-full h-full rounded-full border-2 border-white/20"></div>
            </div>
          ))}

          {/* VIP Box */}
          <div
            ref={targetRef}
            className={`absolute top-1/2 left-1/2 w-20 h-20 bg-gradient-to-br from-amber-300 to-yellow-600 rounded-2xl shadow-[0_0_30px_rgba(251,191,36,0.6)] border-4 border-white/40 flex items-center justify-center cursor-grab active:cursor-grabbing z-40 transition-opacity ${
              isInvulnerable ? 'opacity-50 animate-pulse' : 'opacity-100'
            }`}
            style={{ transform: "translate(0px, 0px)" }} // Use transform instead of left/top for smoother performance if possible, or left/top as requested.
          >
            <ShieldAlert className={`w-10 h-10 text-white drop-shadow-md ${isInvulnerable ? 'text-red-500' : ''}`} />
            <span className="absolute -top-8 text-amber-300 font-bold uppercase tracking-widest text-sm drop-shadow-md">VIP</span>
          </div>

          <Moveable
            target={targetRef}
            draggable={true}
            origin={false}
            onDrag={({ target, transform }) => {
              target.style.transform = transform;
            }}
            // Disable built-in UI to keep it clean
            renderDirections={[]}
            hideDefaultLines={true}
          />
        </div>
      )}
    </div>
  );
}
