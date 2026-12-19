// Bodennebel: eine große, weiche Schicht über dem Abgrund und an den Straßenrändern (ein Draw Call).
// Wabert mit Rauschen, läuft mit der Welt mit, Farbe folgt der Dimension (Nebelfarbe, aufgehellt).
import * as THREE from 'three';
import { TUNING } from '../config/tuning';
import { bendUniforms, BEND_GLSL } from './bend';

export class GroundFog {
  readonly mesh: THREE.Mesh;
  private readonly mat: THREE.ShaderMaterial;

  constructor() {
    const g = new THREE.PlaneGeometry(120, 170, 24, 34);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -78);
    this.mat = new THREE.ShaderMaterial({
      uniforms: {
        ...bendUniforms,
        uScroll: { value: 0 },
        uColor: { value: new THREE.Color() },
        uStrength: { value: TUNING.render.fogLayer },
      },
      vertexShader: /* glsl */ `
        ${BEND_GLSL}
        varying vec3 vW;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vW = w.xyz;
          vec4 mv = viewMatrix * bendWorld(w);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform float uScroll; uniform vec3 uColor; uniform float uStrength; uniform float uTime;
        varying vec3 vW;
        float n2(vec2 p) {
          return sin(p.x * 0.21 + sin(p.y * 0.13 + uTime * 0.2) * 1.8) * sin(p.y * 0.17 + sin(p.x * 0.09 - uTime * 0.15) * 2.1);
        }
        void main() {
          vec2 p = vec2(vW.x, vW.z - uScroll);
          float n = n2(p) * 0.6 + n2(p * 2.3 + 7.0) * 0.4;
          float dens = smoothstep(-0.4, 0.9, n);
          // Straße frei halten, an den Rändern dichter, ganz nah ausblenden
          float side = smoothstep(4.2, 9.0, abs(vW.x));
          float near = smoothstep(-2.0, -18.0, vW.z);
          float a = dens * side * near * uStrength;
          gl_FragColor = vec4(uColor, a);
        }`,
      transparent: true,
      depthWrite: false,
      fog: false,
    });
    this.mesh = new THREE.Mesh(g, this.mat);
    this.mesh.position.y = 0.25;
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }

  update(scroll: number, fogColor: THREE.Color): void {
    this.mat.uniforms.uScroll.value = scroll % 1000;
    (this.mat.uniforms.uColor.value as THREE.Color).copy(fogColor).lerp(WHITE, 0.25);
  }
}

const WHITE = new THREE.Color(1, 1, 1);
