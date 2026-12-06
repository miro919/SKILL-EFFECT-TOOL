'use strict';
// GLSL 정점 및 프래그먼트 셰이더
  const vertex = `
    attribute vec3 aPosition;
    attribute vec3 aNormal;
    uniform mat4 uViewProjection;
    uniform vec3 uPosition;
    uniform vec3 uScale;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    void main() {
      // 월드 좌표 변환
      vWorldPosition = aPosition * uScale + uPosition;
      vNormal = normalize(aNormal / uScale);
      gl_Position = uViewProjection * vec4(vWorldPosition, 1.0);
    }
  `;
  const fragment = `
    precision mediump float;
    varying vec3 vNormal;
    varying vec3 vWorldPosition;
    uniform vec3 uColor;
    uniform vec3 uLightDirection;
    uniform vec3 uCameraPosition;
    uniform float uAlpha;
    uniform float uEmission;
    uniform float uSpecularStrength; // 반사광 강도
    void main() {
      vec3 normal = normalize(vNormal);
      vec3 light = normalize(uLightDirection);

      // 확산광 계산
      float diffuse = max(dot(normal, light), 0.0);
      vec3 viewDirection = normalize(uCameraPosition - vWorldPosition);
      vec3 halfDirection = normalize(light + viewDirection);
      float specular = pow(max(dot(normal, halfDirection), 0.0), 32.0);

      // 주변광 · 확산광 · 반사광 합성
      vec3 lit = uColor * (0.27 + 0.65 * diffuse) + vec3(uSpecularStrength * specular * diffuse);
      vec3 shadedColor = min(lit + uColor * uEmission, vec3(1.0));
      gl_FragColor = vec4(shadedColor, uAlpha);
    }
  `;