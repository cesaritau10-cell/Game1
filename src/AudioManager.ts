export class AudioManager {
  private ctx: AudioContext | null = null;
  private workletNode: AudioWorkletNode | null = null;
  
  private isInitialized = false;
  private muted = false;

  constructor() {}

  async init() {
    if (this.isInitialized) return;
    this.ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    
    try {
      // Load the worklet
      // We use a Blob to ensure it works in all environments without path issues
      const processorCode = `
        class CarAudioProcessor extends AudioWorkletProcessor {
          constructor() {
            super();
            this.phase = 0;
          }

          static get parameterDescriptors() {
            return [
              { name: 'rpm', defaultValue: 800, minValue: 0, maxValue: 10000 },
              { name: 'throttle', defaultValue: 0, minValue: 0, maxValue: 1 },
              { name: 'nitro', defaultValue: 0, minValue: 0, maxValue: 1 },
              { name: 'drift', defaultValue: 0, minValue: 0, maxValue: 1 }
            ];
          }

          process(inputs, outputs, parameters) {
            const output = outputs[0];
            const rpm = parameters.rpm;
            const throttle = parameters.throttle;
            const nitro = parameters.nitro;
            const drift = parameters.drift;

            for (let i = 0; i < output[0].length; i++) {
              const currentRpm = rpm.length > 1 ? rpm[i] : rpm[0];
              const currentThrottle = throttle.length > 1 ? throttle[i] : throttle[0];
              const currentNitro = nitro.length > 1 ? nitro[i] : nitro[0];
              const currentDrift = drift.length > 1 ? drift[i] : drift[0];

              const freq = currentRpm / 60;
              const step = (freq * 2 * Math.PI) / sampleRate;
              this.phase += step;
              
              // Engine synthesis
              let engineSample = Math.sin(this.phase) * 0.5;
              engineSample += Math.sin(this.phase * 2) * 0.25;
              engineSample += (Math.random() * 2 - 1) * 0.05 * currentThrottle;
              engineSample = Math.tanh(engineSample * (1 + currentThrottle * 2));

              // Noise
              const whiteNoise = Math.random() * 2 - 1;
              const nitroSample = whiteNoise * currentNitro * 0.3;
              const driftSample = whiteNoise * currentDrift * 0.2;

              const finalSample = (engineSample * 0.15) + nitroSample + driftSample;

              for (let channel = 0; channel < output.length; channel++) {
                output[channel][i] = finalSample;
              }
            }
            return true;
          }
        }
        registerProcessor('car-audio-processor', CarAudioProcessor);
      `;
      
      const blob = new Blob([processorCode], { type: 'application/javascript' });
      const url = URL.createObjectURL(blob);
      await this.ctx.audioWorklet.addModule(url);
      
      this.workletNode = new AudioWorkletNode(this.ctx, 'car-audio-processor');
      this.workletNode.connect(this.ctx.destination);
      
      this.isInitialized = true;
    } catch (e) {
      console.error("Failed to load AudioWorklet:", e);
      // Fallback or handle error
    }
  }

  update(speed: number, isUsingNitro: boolean, isDrifting: boolean) {
    if (!this.isInitialized || !this.ctx || this.muted || !this.workletNode) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const currentTime = this.ctx.currentTime;
    
    // Map speed to RPM (roughly)
    const rpm = 800 + (speed * 150);
    const throttle = speed > 0.1 ? 0.8 : 0.2;
    
    const rpmParam = this.workletNode.parameters.get('rpm');
    const throttleParam = this.workletNode.parameters.get('throttle');
    const nitroParam = this.workletNode.parameters.get('nitro');
    const driftParam = this.workletNode.parameters.get('drift');

    if (rpmParam) rpmParam.setTargetAtTime(rpm, currentTime, 0.1);
    if (throttleParam) throttleParam.setTargetAtTime(throttle, currentTime, 0.1);
    if (nitroParam) nitroParam.setTargetAtTime(isUsingNitro ? 1 : 0, currentTime, 0.1);
    if (driftParam) driftParam.setTargetAtTime(isDrifting && speed > 5 ? 1 : 0, currentTime, 0.1);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted && this.ctx) {
      this.ctx.suspend();
    } else if (this.ctx) {
      this.ctx.resume();
    }
    return this.muted;
  }
}
