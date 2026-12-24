import { useEffect, useRef } from "react";

interface AudioWaveformProps {
  analyserNode: AnalyserNode | null;
  isRecording: boolean;
  isDark: boolean;
}

export function AudioWaveform({ analyserNode, isRecording, isDark }: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    const dpr = window.devicePixelRatio || 1;
    const width = canvas.clientWidth || 320;
    const height = canvas.clientHeight || 40;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const barCount = 36;
    const dataArray = analyserNode ? new Uint8Array(analyserNode.frequencyBinCount) : null;

    const draw = () => {
      ctx.clearRect(0, 0, width, height);

      if (isRecording && analyserNode && dataArray) {
        analyserNode.getByteFrequencyData(dataArray);
      }

      const gap = 3;
      const barWidth = Math.max(2, (width - gap * (barCount - 1)) / barCount);

      for (let i = 0; i < barCount; i++) {
        let barHeight = 3;
        if (isRecording && dataArray) {
          const binIndex = Math.min(dataArray.length - 1, Math.floor((i / barCount) * (dataArray.length * 0.7)));
          const value = dataArray[binIndex] / 255;
          barHeight = Math.max(4, value * (height - 6));
        }

        const x = i * (barWidth + gap);
        const y = (height - barHeight) / 2;

        ctx.fillStyle = isRecording
          ? "#DC2626"
          : isDark
          ? "rgba(148, 163, 184, 0.28)"
          : "rgba(100, 116, 139, 0.25)";

        ctx.beginPath();
        ctx.roundRect(x, y, barWidth, barHeight, 1.5);
        ctx.fill();
      }

      if (isRecording) {
        animId = requestAnimationFrame(draw);
      }
    };

    draw();

    return () => {
      if (animId) cancelAnimationFrame(animId);
    };
  }, [analyserNode, isRecording, isDark]);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Microphone audio level waveform"
      className="h-10 w-full max-w-xs"
    />
  );
}
