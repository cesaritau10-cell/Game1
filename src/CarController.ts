import * as THREE from 'three';

export interface CarStats {
  maxSpeed: number;
  acceleration: number;
  reverseAcceleration: number;
  turnSpeed: number;
  nitroMultiplier: number;
  maxNitro: number;
  nitroConsumption: number;
  nitroRegenRate: number;
  driftNitroBonus: number;
  normalGrip: number;
  driftGrip: number;
}

export const DEFAULT_STATS: CarStats = {
  maxSpeed: 50,
  acceleration: 30,
  reverseAcceleration: 15,
  turnSpeed: 2.5, // Adjusted for radians/sec
  nitroMultiplier: 1.5,
  maxNitro: 100,
  nitroConsumption: 25,
  nitroRegenRate: 5,
  driftNitroBonus: 10,
  normalGrip: 0.95,
  driftGrip: 0.2,
};

export class CarController {
  position: THREE.Vector3 = new THREE.Vector3();
  velocity: THREE.Vector3 = new THREE.Vector3();
  rotation: number = 0; // Rotation around Y axis in radians
  
  currentNitro: number = 100;
  isDrifting: boolean = false;
  isUsingNitro: boolean = false;
  
  moveInput: number = 0;
  turnInput: number = 0;

  stats: CarStats;

  constructor(stats: CarStats = DEFAULT_STATS) {
    this.stats = stats;
    this.currentNitro = stats.maxNitro;
  }

  update(dt: number) {
    this.manageNitro(dt);
    this.handleMotor(dt);
    this.handleSteering(dt);
    this.applyLateralFriction(dt);
    
    // Apply velocity to position
    const deltaPos = this.velocity.clone().multiplyScalar(dt);
    this.position.add(deltaPos);
  }

  private manageNitro(dt: number) {
    if (this.isUsingNitro && this.currentNitro > 0) {
      this.currentNitro -= this.stats.nitroConsumption * dt;
    } else {
      const totalRegen = this.isDrifting 
        ? this.stats.nitroRegenRate + this.stats.driftNitroBonus 
        : this.stats.nitroRegenRate;
      this.currentNitro += totalRegen * dt;
    }
    this.currentNitro = Math.max(0, Math.min(this.stats.maxNitro, this.currentNitro));
  }

  private handleMotor(dt: number) {
    const speedMultiplier = (this.isUsingNitro && this.currentNitro > 0) ? this.stats.nitroMultiplier : 1;
    const currentMax = this.stats.maxSpeed * speedMultiplier;
    
    const forward = new THREE.Vector3(Math.sin(this.rotation), 0, Math.cos(this.rotation));
    const speed = this.velocity.length();

    if (speed < currentMax) {
      const effort = this.moveInput > 0 ? this.stats.acceleration : this.stats.reverseAcceleration;
      const force = forward.clone().multiplyScalar(this.moveInput * effort * speedMultiplier * dt);
      this.velocity.add(force);
    }

    // Apply some drag/friction so it doesn't slide forever
    this.velocity.multiplyScalar(0.99);
  }

  private handleSteering(dt: number) {
    const speed = this.velocity.length();
    
    if (speed > 0.5) {
      // Check if we are moving forward or backward
      const forward = new THREE.Vector3(Math.sin(this.rotation), 0, Math.cos(this.rotation));
      const direction = this.velocity.dot(forward) >= 0 ? 1 : -1;
      
      const actualTurnSpeed = this.isDrifting ? this.stats.turnSpeed * 1.5 : this.stats.turnSpeed;
      
      // Scale turn speed with velocity ratio
      // Responsive at low speeds (high sensitivity), smoother at high speeds (low sensitivity)
      const speedRatio = Math.min(speed / this.stats.maxSpeed, 1);
      const sensitivity = 1.0 - (speedRatio * 0.6); // 100% sensitivity at low speed, 40% at max speed
      
      const turnAmount = this.turnInput * actualTurnSpeed * direction * dt * sensitivity;
      
      this.rotation += turnAmount;
    }
  }

  private applyLateralFriction(dt: number) {
    const right = new THREE.Vector3(Math.cos(this.rotation), 0, -Math.sin(this.rotation));
    const sideVelocity = right.clone().multiplyScalar(this.velocity.dot(right));
    
    const grip = this.isDrifting ? this.stats.driftGrip : this.stats.normalGrip;
    
    // Unity: rb.velocity -= sideVelocity * grip
    // In our loop, we need to scale this by dt or just use a fixed factor if dt is stable
    // Since grip is 0-1, we can treat it as a damping factor
    this.velocity.sub(sideVelocity.multiplyScalar(grip));
  }
}
