/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CarController, DEFAULT_STATS } from './CarController';
import { AudioManager } from './AudioManager';
import { Gauge, Zap, Info, RotateCcw, ChevronLeft, ChevronRight, ChevronUp, ChevronDown, Flame, Disc, Volume2, VolumeX } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const containerRef = useRef<HTMLDivElement>(null);
  const [nitro, setNitro] = useState(100);
  const [speed, setSpeed] = useState(0);
  const [isDrifting, setIsDrifting] = useState(false);
  const [isUsingNitro, setIsUsingNitro] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [forceControls, setForceControls] = useState(false);
  const [isMuted, setIsMuted] = useState(false);

  const carControllerRef = useRef(new CarController(DEFAULT_STATS));
  const audioManagerRef = useRef(new AudioManager());
  const keysRef = useRef<Record<string, boolean>>({});

  useEffect(() => {
    setIsMobile('ontouchstart' in window || navigator.maxTouchPoints > 0);
  }, []);

  useEffect(() => {
    if (!containerRef.current) return;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0a0a0a);
    scene.fog = new THREE.Fog(0x0a0a0a, 20, 100);

    const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    containerRef.current.appendChild(renderer.domElement);

    // Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 20, 10);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    // Ground
    const groundGeometry = new THREE.PlaneGeometry(2000, 2000);
    const groundMaterial = new THREE.MeshStandardMaterial({ 
      color: 0x111111,
      roughness: 0.9,
      metalness: 0.1
    });
    const ground = new THREE.Mesh(groundGeometry, groundMaterial);
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    // Starfield
    const starGeom = new THREE.BufferGeometry();
    const starCount = 2000;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount * 3; i++) {
      starPositions[i] = (Math.random() - 0.5) * 1000;
    }
    starGeom.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.5 });
    const stars = new THREE.Points(starGeom, starMat);
    scene.add(stars);

    // Road System
    const roadWidth = 20;
    const roadLength = 2000;
    
    // Main Road (Vertical)
    const roadGeom = new THREE.PlaneGeometry(roadWidth, roadLength);
    const roadMat = new THREE.MeshStandardMaterial({ color: 0x222222 });
    const mainRoad = new THREE.Mesh(roadGeom, roadMat);
    mainRoad.rotation.x = -Math.PI / 2;
    mainRoad.position.y = 0.01;
    scene.add(mainRoad);

    // Road Lines
    const lineGeom = new THREE.PlaneGeometry(0.5, 4);
    const lineMat = new THREE.MeshStandardMaterial({ color: 0xffcc00, emissive: 0xffcc00, emissiveIntensity: 0.5 });
    for (let i = -roadLength/2; i < roadLength/2; i += 10) {
      const line = new THREE.Mesh(lineGeom, lineMat);
      line.rotation.x = -Math.PI / 2;
      line.position.set(0, 0.02, i);
      scene.add(line);
    }

    // Side Road (Horizontal)
    const sideRoad = new THREE.Mesh(new THREE.PlaneGeometry(roadLength, roadWidth), roadMat);
    sideRoad.rotation.x = -Math.PI / 2;
    sideRoad.position.y = 0.01;
    scene.add(sideRoad);

    // City Buildings & Neon Design
    const buildingColors = [0x00ffff, 0xff00ff, 0x00ff00, 0xff8800];
    for (let i = 0; i < 200; i++) {
      const w = 5 + Math.random() * 15;
      const h = 10 + Math.random() * 50;
      const d = 5 + Math.random() * 15;
      
      const bGeom = new THREE.BoxGeometry(w, h, d);
      const bMat = new THREE.MeshStandardMaterial({ 
        color: 0x050505,
        roughness: 0.5,
        metalness: 0.8
      });
      const building = new THREE.Mesh(bGeom, bMat);
      
      // Position buildings away from roads
      let x, z;
      do {
        x = (Math.random() - 0.5) * 400;
        z = (Math.random() - 0.5) * 400;
      } while (Math.abs(x) < roadWidth/2 + 10 || Math.abs(z) < roadWidth/2 + 10);
      
      building.position.set(x, h/2, z);
      building.castShadow = true;
      building.receiveShadow = true;
      scene.add(building);

      // Neon Windows/Stripes
      const neonColor = buildingColors[Math.floor(Math.random() * buildingColors.length)];
      const stripeGeom = new THREE.BoxGeometry(w + 0.2, 0.5, d + 0.2);
      const stripeMat = new THREE.MeshStandardMaterial({ 
        color: neonColor, 
        emissive: neonColor, 
        emissiveIntensity: 2 
      });
      
      for (let j = 0; j < 3; j++) {
        const stripe = new THREE.Mesh(stripeGeom, stripeMat);
        stripe.position.set(x, Math.random() * h, z);
        scene.add(stripe);
      }
    }

    // Street Lights
    const poleGeom = new THREE.CylinderGeometry(0.1, 0.1, 8);
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x333333 });
    for (let i = -500; i < 500; i += 40) {
      if (Math.abs(i) < 10) continue;
      
      [-roadWidth/2 - 1, roadWidth/2 + 1].forEach(xPos => {
        const pole = new THREE.Mesh(poleGeom, poleMat);
        pole.position.set(xPos, 4, i);
        scene.add(pole);
        
        const lightBox = new THREE.Mesh(
          new THREE.BoxGeometry(1, 0.2, 0.5),
          new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 1 })
        );
        lightBox.position.set(xPos + (xPos > 0 ? -0.5 : 0.5), 8, i);
        scene.add(lightBox);
      });
    }

    // Grid helper (subtle)
    const grid = new THREE.GridHelper(2000, 100, 0x222222, 0x111111);
    scene.add(grid);

    // Car Model (Simple Group)
    const carGroup = new THREE.Group();
    
    // Body
    const bodyGeom = new THREE.BoxGeometry(1.2, 0.5, 2.2);
    const bodyMat = new THREE.MeshStandardMaterial({ color: 0xff3300 });
    const body = new THREE.Mesh(bodyGeom, bodyMat);
    body.position.y = 0.4;
    body.castShadow = true;
    carGroup.add(body);

    // Cabin
    const cabinGeom = new THREE.BoxGeometry(1, 0.4, 1);
    const cabinMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const cabin = new THREE.Mesh(cabinGeom, cabinMat);
    cabin.position.y = 0.85;
    cabin.position.z = -0.2;
    cabin.castShadow = true;
    carGroup.add(cabin);

    // Wheels
    const wheelGeom = new THREE.CylinderGeometry(0.3, 0.3, 0.2, 16);
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x111111 });
    const wheelPositions = [
      [-0.65, 0.3, 0.8], [0.65, 0.3, 0.8],
      [-0.65, 0.3, -0.8], [0.65, 0.3, -0.8]
    ];
    
    wheelPositions.forEach(pos => {
      const wheel = new THREE.Mesh(wheelGeom, wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(pos[0], pos[1], pos[2]);
      carGroup.add(wheel);
    });

    scene.add(carGroup);

    // Input Handling
    const handleKeyDown = (e: KeyboardEvent) => { keysRef.current[e.code] = true; };
    const handleKeyUp = (e: KeyboardEvent) => { keysRef.current[e.code] = false; };
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);

    // Game Loop
    let lastTime = performance.now();
    const animate = () => {
      const currentTime = performance.now();
      const dt = (currentTime - lastTime) / 1000;
      lastTime = currentTime;

      // Update Inputs
      const car = carControllerRef.current;
      car.moveInput = (keysRef.current['ArrowUp'] || keysRef.current['KeyW'] ? 1 : 0) - 
                      (keysRef.current['ArrowDown'] || keysRef.current['KeyS'] ? 1 : 0);
      car.turnInput = (keysRef.current['ArrowLeft'] || keysRef.current['KeyA'] ? 1 : 0) - 
                      (keysRef.current['ArrowRight'] || keysRef.current['KeyD'] ? 1 : 0);
      car.isDrifting = !!keysRef.current['Space'];
      car.isUsingNitro = !!keysRef.current['ShiftLeft'] || !!keysRef.current['ShiftRight'];

      // Physics Update
      car.update(dt);

      // Sync Visuals
      carGroup.position.copy(car.position);
      carGroup.rotation.y = car.rotation;

      // Camera Follow
      const camOffset = new THREE.Vector3(0, 5, -10).applyAxisAngle(new THREE.Vector3(0, 1, 0), car.rotation);
      camera.position.copy(car.position).add(camOffset);
      camera.lookAt(car.position);

      // UI Update
      setNitro(car.currentNitro);
      setSpeed(car.velocity.length());
      setIsDrifting(car.isDrifting);
      setIsUsingNitro(car.isUsingNitro && car.currentNitro > 0);

      // Audio Update
      audioManagerRef.current.update(
        car.velocity.length(),
        car.isUsingNitro && car.currentNitro > 0,
        car.isDrifting
      );

      renderer.render(scene, camera);
      requestAnimationFrame(animate);
    };

    animate();

    // Resize handling
    const handleResize = () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('resize', handleResize);
      renderer.dispose();
      if (containerRef.current) {
        containerRef.current.removeChild(renderer.domElement);
      }
    };
  }, []);

  const resetCar = () => {
    carControllerRef.current.position.set(0, 0, 0);
    carControllerRef.current.velocity.set(0, 0, 0);
    carControllerRef.current.rotation = 0;
    carControllerRef.current.currentNitro = DEFAULT_STATS.maxNitro;
  };

  const toggleMute = () => {
    const muted = audioManagerRef.current.toggleMute();
    setIsMuted(muted);
  };

  const startEngine = async () => {
    await audioManagerRef.current.init();
    setShowInstructions(false);
  };

  return (
    <div className="relative w-full h-screen overflow-hidden bg-black font-sans text-white">
      <div ref={containerRef} className="absolute inset-0" />

      {/* HUD Overlay */}
      <div className="absolute inset-0 pointer-events-none flex flex-col justify-between p-8">
        {/* Top Bar */}
        <div className="flex justify-between items-start">
          <div className="flex flex-col gap-2">
            <h1 className="text-4xl font-black italic tracking-tighter text-white uppercase">
              Nitro <span className="text-orange-500">Drift</span>
            </h1>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2 bg-black/50 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full">
                <Gauge size={16} className="text-orange-500" />
                <span className="font-mono text-sm font-bold">{(speed * 3.6).toFixed(0)} KM/H</span>
              </div>
              <button 
                onClick={resetCar}
                className="pointer-events-auto flex items-center gap-2 bg-black/50 hover:bg-white/10 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full transition-colors"
              >
                <RotateCcw size={16} />
                <span className="text-xs font-bold uppercase tracking-wider">Reset</span>
              </button>
              <button 
                onClick={toggleMute}
                className="pointer-events-auto flex items-center gap-2 bg-black/50 hover:bg-white/10 backdrop-blur-md border border-white/10 px-3 py-1 rounded-full transition-colors"
              >
                {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                <span className="text-xs font-bold uppercase tracking-wider">{isMuted ? "Unmute" : "Mute"}</span>
              </button>
            </div>
          </div>

          <button 
            onClick={() => setShowInstructions(!showInstructions)}
            className="pointer-events-auto p-2 bg-black/50 hover:bg-white/10 backdrop-blur-md border border-white/10 rounded-full transition-colors"
          >
            <Info size={20} />
          </button>
        </div>

        {/* Bottom Bar */}
        <div className="flex flex-col items-center gap-6">
          {/* Drift Indicator */}
          <AnimatePresence>
            {isDrifting && (
              <motion.div
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                className="bg-orange-500 text-black font-black px-6 py-1 rounded-sm skew-x-[-12deg] text-2xl uppercase italic"
              >
                Drifting
              </motion.div>
            )}
          </AnimatePresence>

          {/* Nitro Bar */}
          <div className="w-full max-w-md flex flex-col gap-2">
            <div className="flex justify-between items-end px-1">
              <div className="flex items-center gap-2">
                <Zap size={18} className={isUsingNitro ? "text-orange-500 animate-pulse" : "text-gray-400"} />
                <span className="text-xs font-bold uppercase tracking-widest opacity-70">Nitro System</span>
              </div>
              <span className="font-mono text-xl font-black">{Math.round(nitro)}%</span>
            </div>
            <div className="h-3 w-full bg-white/10 rounded-full overflow-hidden border border-white/5">
              <motion.div 
                className="h-full bg-gradient-to-r from-orange-600 to-orange-400"
                initial={false}
                animate={{ width: `${nitro}%` }}
                transition={{ type: 'spring', bounce: 0, duration: 0.2 }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Controls */}
      {(isMobile || forceControls) && (
        <div className="absolute inset-0 pointer-events-none flex items-end justify-between p-6 pb-12 z-40">
          {/* Steering */}
          <div className="flex gap-4 pointer-events-auto">
            <button
              onPointerDown={() => { keysRef.current['KeyA'] = true; }}
              onPointerUp={() => { keysRef.current['KeyA'] = false; }}
              onPointerLeave={() => { keysRef.current['KeyA'] = false; }}
              className="w-20 h-20 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center active:bg-orange-500 active:scale-95 transition-all touch-none"
            >
              <ChevronLeft size={40} />
            </button>
            <button
              onPointerDown={() => { keysRef.current['KeyD'] = true; }}
              onPointerUp={() => { keysRef.current['KeyD'] = false; }}
              onPointerLeave={() => { keysRef.current['KeyD'] = false; }}
              className="w-20 h-20 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center active:bg-orange-500 active:scale-95 transition-all touch-none"
            >
              <ChevronRight size={40} />
            </button>
          </div>

          {/* Pedals & Actions */}
          <div className="flex flex-col gap-4 items-end pointer-events-auto">
            <div className="flex gap-4">
              <button
                onPointerDown={() => { keysRef.current['Space'] = true; }}
                onPointerUp={() => { keysRef.current['Space'] = false; }}
                onPointerLeave={() => { keysRef.current['Space'] = false; }}
                className="w-16 h-16 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center active:bg-orange-500 active:scale-95 transition-all touch-none"
              >
                <Disc size={28} />
              </button>
              <button
                onPointerDown={() => { keysRef.current['ShiftLeft'] = true; }}
                onPointerUp={() => { keysRef.current['ShiftLeft'] = false; }}
                onPointerLeave={() => { keysRef.current['ShiftLeft'] = false; }}
                className="w-16 h-16 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center active:bg-orange-500 active:scale-95 transition-all touch-none"
              >
                <Flame size={28} />
              </button>
            </div>
            <div className="flex gap-4">
              <button
                onPointerDown={() => { keysRef.current['KeyS'] = true; }}
                onPointerUp={() => { keysRef.current['KeyS'] = false; }}
                onPointerLeave={() => { keysRef.current['KeyS'] = false; }}
                className="w-20 h-20 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center active:bg-red-500 active:scale-95 transition-all touch-none"
              >
                <ChevronDown size={40} />
              </button>
              <button
                onPointerDown={() => { keysRef.current['KeyW'] = true; }}
                onPointerUp={() => { keysRef.current['KeyW'] = false; }}
                onPointerLeave={() => { keysRef.current['KeyW'] = false; }}
                className="w-20 h-20 bg-black/40 backdrop-blur-xl border border-white/10 rounded-2xl flex items-center justify-center active:bg-emerald-500 active:scale-95 transition-all touch-none"
              >
                <ChevronUp size={40} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Instructions Modal */}
      <AnimatePresence>
        {showInstructions && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-zinc-900 border border-white/10 p-8 rounded-3xl max-w-lg w-full shadow-2xl"
            >
              <h2 className="text-3xl font-black italic uppercase mb-6 border-b border-white/10 pb-4">Controls</h2>
              <div className="grid grid-cols-2 gap-8 mb-8">
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 font-medium">Drive</span>
                    <span className="bg-white/10 px-2 py-1 rounded text-xs font-bold">W / ↑</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 font-medium">Steer</span>
                    <span className="bg-white/10 px-2 py-1 rounded text-xs font-bold">A,D / ←,→</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 font-medium">Brake / Reverse</span>
                    <span className="bg-white/10 px-2 py-1 rounded text-xs font-bold">S / ↓</span>
                  </div>
                </div>
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 font-medium">Drift</span>
                    <span className="bg-white/10 px-2 py-1 rounded text-xs font-bold">SPACE</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 font-medium">Nitro</span>
                    <span className="bg-white/10 px-2 py-1 rounded text-xs font-bold">SHIFT</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-zinc-400 font-medium">Reset</span>
                    <span className="bg-white/10 px-2 py-1 rounded text-xs font-bold">R</span>
                  </div>
                </div>
              </div>
              <div className="bg-orange-500/10 border border-orange-500/20 p-4 rounded-xl mb-8">
                <p className="text-orange-200 text-sm leading-relaxed">
                  <span className="font-bold text-orange-400">Pro Tip:</span> Drifting regenerates Nitro much faster than normal driving. Use it to keep your boost tank full!
                </p>
              </div>
              
              <div className="flex items-center gap-4 mb-8">
                <button 
                  onClick={() => setForceControls(!forceControls)}
                  className="flex-1 bg-zinc-800 hover:bg-zinc-700 text-white text-xs font-bold py-3 rounded-xl transition-colors uppercase tracking-wider border border-white/5"
                >
                  {forceControls ? "Hide Touch Controls" : "Show Touch Controls"}
                </button>
              </div>

              <button 
                onClick={startEngine}
                className="w-full bg-white text-black font-black py-4 rounded-xl hover:bg-orange-500 transition-colors uppercase tracking-widest"
              >
                Start Engine
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
