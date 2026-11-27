"use client";

/**
 * ElevenLabs UI `orb` (https://ui.elevenlabs.io/docs/components/orb) — a WebGL
 * blob that breathes with a voice conversation. Same shader and motion as the
 * registry's, with these changes:
 * - plain three.js instead of `@react-three/fiber`: fiber adds its elements to
 *   React's global JSX types, which turns every `ElementType` icon prop in the
 *   app into `never`; one mesh and a render loop do not need it;
 * - its colours default to our tokens (`--primary` → `--primary-disabled-light`),
 *   read from CSS — WebGL cannot take a CSS variable, so they are resolved to rgb
 *   first, again when the theme flips;
 * - the noise texture is served from `public/ai/` instead of ElevenLabs' CDN.
 *
 * Pulls in three.js — import it through `orb.lazy.tsx`, never directly.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";

export type AgentState = null | "thinking" | "listening" | "talking";

const PERLIN_NOISE_URL = "/ai/perlin-noise.png";

/** The token pair the orb ramps between — dark first, light second. */
const DEFAULT_COLOR_TOKENS: [string, string] = ["--primary", "--primary-disabled-light"];

export interface OrbProps {
  /** Any CSS colours; default: the brand tokens. */
  colors?: [string, string];
  seed?: number;
  agentState?: AgentState;
  /** `auto` animates from `agentState`; `manual` follows the volume inputs. */
  volumeMode?: "auto" | "manual";
  /** 0–1, read every frame in `manual` mode — the microphone. */
  getInputVolume?: () => number;
  /** 0–1, read every frame in `manual` mode — the agent's voice. */
  getOutputVolume?: () => number;
  className?: string;
}

export function Orb({
  colors,
  seed,
  agentState = null,
  volumeMode = "auto",
  getInputVolume,
  getOutputVolume,
  className,
}: OrbProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  // Read every frame — the loop is set up once and must see the latest props.
  const live = useRef({ colors, agentState, volumeMode, getInputVolume, getOutputVolume });
  useEffect(() => {
    live.current = { colors, agentState, volumeMode, getInputVolume, getOutputVolume };
  });

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    container.appendChild(renderer.domElement);

    // fiber's default camera — the 3.5-radius disc fills ~90% of the box.
    const camera = new THREE.PerspectiveCamera(75, 1, 0.1, 1000);
    camera.position.z = 5;
    const scene = new THREE.Scene();

    const random = splitmix32(seed ?? Math.floor(Math.random() * 2 ** 32));
    const offsets = new Float32Array(Array.from({ length: 7 }, () => random() * Math.PI * 2));

    const texture = new THREE.TextureLoader().load(PERLIN_NOISE_URL);
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;

    const resolver = createColorResolver();
    const resolveColors = (): [string, string] =>
      live.current.colors ?? [resolver(DEFAULT_COLOR_TOKENS[0]), resolver(DEFAULT_COLOR_TOKENS[1])];
    const isDark = () => document.documentElement.classList.contains("dark");

    const initial = resolveColors();
    const targetColor1 = new THREE.Color(initial[0]);
    const targetColor2 = new THREE.Color(initial[1]);
    const uniforms = {
      uColor1: new THREE.Uniform(new THREE.Color(initial[0])),
      uColor2: new THREE.Uniform(new THREE.Color(initial[1])),
      uOffsets: { value: offsets },
      uPerlinTexture: new THREE.Uniform(texture),
      uTime: new THREE.Uniform(0),
      uAnimation: new THREE.Uniform(0.1),
      uInverted: new THREE.Uniform(isDark() ? 1 : 0),
      uInputVolume: new THREE.Uniform(0),
      uOutputVolume: new THREE.Uniform(0),
      uOpacity: new THREE.Uniform(0),
    };
    const geometry = new THREE.CircleGeometry(3.5, 64);
    const material = new THREE.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader,
      transparent: true,
    });
    scene.add(new THREE.Mesh(geometry, material));

    // The theme flips: the ramp inverts and the token colours change.
    const applyTheme = () => {
      uniforms.uInverted.value = isDark() ? 1 : 0;
      const [c1, c2] = resolveColors();
      targetColor1.set(c1);
      targetColor2.set(c2);
    };
    const themeObserver = new MutationObserver(applyTheme);
    themeObserver.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const resize = () => {
      const { width, height } = container.getBoundingClientRect();
      if (width === 0 || height === 0) return;
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    resize();
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);

    const canvas = renderer.domElement;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      setTimeout(() => renderer.forceContextRestore(), 1);
    };
    canvas.addEventListener("webglcontextlost", onContextLost, false);

    let curIn = 0;
    let curOut = 0;
    let animSpeed = 0.1;
    let colorsKey = "";
    const timer = new THREE.Timer();
    let frame = 0;

    const tick = (timestamp: number) => {
      frame = requestAnimationFrame(tick);
      timer.update(timestamp);
      const delta = Math.min(timer.getDelta(), 0.1);
      const props = live.current;

      if (props.colors && props.colors.join() !== colorsKey) {
        colorsKey = props.colors.join();
        targetColor1.set(props.colors[0]);
        targetColor2.set(props.colors[1]);
      }

      uniforms.uTime.value += delta * 0.5;
      if (uniforms.uOpacity.value < 1) {
        uniforms.uOpacity.value = Math.min(1, uniforms.uOpacity.value + delta * 2);
      }

      let targetIn = 0;
      let targetOut = 0.3;
      if (props.volumeMode === "manual") {
        targetIn = clamp01(props.getInputVolume?.() ?? 0);
        targetOut = clamp01(props.getOutputVolume?.() ?? 0);
      } else {
        const t = uniforms.uTime.value * 2;
        if (props.agentState === null) {
          targetIn = 0;
          targetOut = 0.3;
        } else if (props.agentState === "listening") {
          targetIn = clamp01(0.55 + Math.sin(t * 3.2) * 0.35);
          targetOut = 0.45;
        } else if (props.agentState === "talking") {
          targetIn = clamp01(0.65 + Math.sin(t * 4.8) * 0.22);
          targetOut = clamp01(0.75 + Math.sin(t * 3.6) * 0.22);
        } else {
          const base = 0.38 + 0.07 * Math.sin(t * 0.7);
          const wander = 0.05 * Math.sin(t * 2.1) * Math.sin(t * 0.37 + 1.2);
          targetIn = clamp01(base + wander);
          targetOut = clamp01(0.48 + 0.12 * Math.sin(t * 1.05 + 0.6));
        }
      }

      curIn += (targetIn - curIn) * 0.2;
      curOut += (targetOut - curOut) * 0.2;

      const targetSpeed = 0.1 + (1 - Math.pow(curOut - 1, 2)) * 0.9;
      animSpeed += (targetSpeed - animSpeed) * 0.12;

      uniforms.uAnimation.value += delta * animSpeed;
      uniforms.uInputVolume.value = curIn;
      uniforms.uOutputVolume.value = curOut;
      uniforms.uColor1.value.lerp(targetColor1, 0.08);
      uniforms.uColor2.value.lerp(targetColor2, 0.08);

      renderer.render(scene, camera);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      themeObserver.disconnect();
      resizeObserver.disconnect();
      canvas.removeEventListener("webglcontextlost", onContextLost, false);
      timer.dispose();
      geometry.dispose();
      material.dispose();
      texture.dispose();
      renderer.dispose();
      canvas.remove();
    };
    // The seed shapes the blob for its lifetime; everything else is read per frame.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={containerRef} className={className ?? "relative h-full w-full"} />;
}

/**
 * Resolves a CSS custom property to an `rgb()` string three.js can parse (it does
 * not read `oklch()` or `color-mix()`) by painting it on a 1px canvas.
 */
function createColorResolver() {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });
  return (token: string) => {
    if (!context) return "#000000";
    const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = value || "transparent";
    context.fillRect(0, 0, 1, 1);
    const [r = 0, g = 0, b = 0] = context.getImageData(0, 0, 1, 1).data;
    return `rgb(${r}, ${g}, ${b})`;
  };
}

function splitmix32(a: number) {
  return function () {
    a |= 0;
    a = (a + 0x9e3779b9) | 0;
    let t = a ^ (a >>> 16);
    t = Math.imul(t, 0x21f0aaad);
    t = t ^ (t >>> 15);
    t = Math.imul(t, 0x735a2d97);
    return ((t = t ^ (t >>> 15)) >>> 0) / 4294967296;
  };
}

function clamp01(n: number) {
  if (!Number.isFinite(n)) return 0;
  return Math.min(1, Math.max(0, n));
}

const vertexShader = /* glsl */ `
uniform float uTime;
uniform sampler2D uPerlinTexture;
varying vec2 vUv;

void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const fragmentShader = /* glsl */ `
uniform float uTime;
uniform float uAnimation;
uniform float uInverted;
uniform float uOffsets[7];
uniform vec3 uColor1;
uniform vec3 uColor2;
uniform float uInputVolume;
uniform float uOutputVolume;
uniform float uOpacity;
uniform sampler2D uPerlinTexture;
varying vec2 vUv;

const float PI = 3.14159265358979323846;

bool drawOval(vec2 polarUv, vec2 polarCenter, float a, float b, bool reverseGradient, float softness, out vec4 color) {
    vec2 p = polarUv - polarCenter;
    float oval = (p.x * p.x) / (a * a) + (p.y * p.y) / (b * b);

    float edge = smoothstep(1.0, 1.0 - softness, oval);

    if (edge > 0.0) {
        float gradient = reverseGradient ? (1.0 - (p.x / a + 1.0) / 2.0) : ((p.x / a + 1.0) / 2.0);
        gradient = mix(0.5, gradient, 0.1);
        color = vec4(vec3(gradient), 0.85 * edge);
        return true;
    }
    return false;
}

vec3 colorRamp(float grayscale, vec3 color1, vec3 color2, vec3 color3, vec3 color4) {
    if (grayscale < 0.33) {
        return mix(color1, color2, grayscale * 3.0);
    } else if (grayscale < 0.66) {
        return mix(color2, color3, (grayscale - 0.33) * 3.0);
    } else {
        return mix(color3, color4, (grayscale - 0.66) * 3.0);
    }
}

vec2 hash2(vec2 p) {
    return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}

float noise2D(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);

    vec2 u = f * f * (3.0 - 2.0 * f);
    float n = mix(
        mix(dot(hash2(i + vec2(0.0, 0.0)), f - vec2(0.0, 0.0)),
            dot(hash2(i + vec2(1.0, 0.0)), f - vec2(1.0, 0.0)), u.x),
        mix(dot(hash2(i + vec2(0.0, 1.0)), f - vec2(0.0, 1.0)),
            dot(hash2(i + vec2(1.0, 1.0)), f - vec2(1.0, 1.0)), u.x),
        u.y
    );

    return 0.5 + 0.5 * n;
}

float sharpRing(vec3 decomposed, float time) {
    float ringStart = 1.0;
    float ringWidth = 0.3;
    float noiseScale = 5.0;

    float noise = mix(
        noise2D(vec2(decomposed.x, time) * noiseScale),
        noise2D(vec2(decomposed.y, time) * noiseScale),
        decomposed.z
    );

    noise = (noise - 0.5) * 2.5;

    return ringStart + noise * ringWidth * 1.5;
}

float smoothRing(vec3 decomposed, float time) {
    float ringStart = 0.9;
    float ringWidth = 0.2;
    float noiseScale = 6.0;

    float noise = mix(
        noise2D(vec2(decomposed.x, time) * noiseScale),
        noise2D(vec2(decomposed.y, time) * noiseScale),
        decomposed.z
    );

    noise = (noise - 0.5) * 5.0;

    return ringStart + noise * ringWidth;
}

float flow(vec3 decomposed, float time) {
    return mix(
        texture(uPerlinTexture, vec2(time, decomposed.x / 2.0)).r,
        texture(uPerlinTexture, vec2(time, decomposed.y / 2.0)).r,
        decomposed.z
    );
}

void main() {
    vec2 uv = vUv * 2.0 - 1.0;

    float radius = length(uv);
    float theta = atan(uv.y, uv.x);
    if (theta < 0.0) theta += 2.0 * PI;

    vec3 decomposed = vec3(
        theta / (2.0 * PI),
        mod(theta / (2.0 * PI) + 0.5, 1.0) + 1.0,
        abs(theta / PI - 1.0)
    );

    float noise = flow(decomposed, radius * 0.03 - uAnimation * 0.2) - 0.5;
    theta += noise * mix(0.08, 0.25, uOutputVolume);

    vec4 color = vec4(1.0, 1.0, 1.0, 1.0);

    float originalCenters[7] = float[7](0.0, 0.5 * PI, 1.0 * PI, 1.5 * PI, 2.0 * PI, 2.5 * PI, 3.0 * PI);

    float centers[7];
    for (int i = 0; i < 7; i++) {
        centers[i] = originalCenters[i] + 0.5 * sin(uTime / 20.0 + uOffsets[i]);
    }

    float a, b;
    vec4 ovalColor;

    for (int i = 0; i < 7; i++) {
        float noise = texture(uPerlinTexture, vec2(mod(centers[i] + uTime * 0.05, 1.0), 0.5)).r;
        a = 0.5 + noise * 0.3;
        b = noise * mix(3.5, 2.5, uInputVolume);
        bool reverseGradient = (i % 2 == 1);

        float distTheta = min(
            abs(theta - centers[i]),
            min(
                abs(theta + 2.0 * PI - centers[i]),
                abs(theta - 2.0 * PI - centers[i])
            )
        );
        float distRadius = radius;

        float softness = 0.6;

        if (drawOval(vec2(distTheta, distRadius), vec2(0.0, 0.0), a, b, reverseGradient, softness, ovalColor)) {
            color.rgb = mix(color.rgb, ovalColor.rgb, ovalColor.a);
            color.a = max(color.a, ovalColor.a);
        }
    }

    float ringRadius1 = sharpRing(decomposed, uTime * 0.1);
    float ringRadius2 = smoothRing(decomposed, uTime * 0.1);

    float inputRadius1 = radius + uInputVolume * 0.2;
    float inputRadius2 = radius + uInputVolume * 0.15;
    float opacity1 = mix(0.2, 0.6, uInputVolume);
    float opacity2 = mix(0.15, 0.45, uInputVolume);

    float ringAlpha1 = (inputRadius2 >= ringRadius1) ? opacity1 : 0.0;
    float ringAlpha2 = smoothstep(ringRadius2 - 0.05, ringRadius2 + 0.05, inputRadius1) * opacity2;

    float totalRingAlpha = max(ringAlpha1, ringAlpha2);

    vec3 ringColor = vec3(1.0);
    color.rgb = 1.0 - (1.0 - color.rgb) * (1.0 - ringColor * totalRingAlpha);

    vec3 color1 = vec3(0.0, 0.0, 0.0);
    vec3 color2 = uColor1;
    vec3 color3 = uColor2;
    vec3 color4 = vec3(1.0, 1.0, 1.0);

    float luminance = mix(color.r, 1.0 - color.r, uInverted);
    color.rgb = colorRamp(luminance, color1, color2, color3, color4);

    color.a *= uOpacity;

    gl_FragColor = color;
}
`;
