  'use strict';
  const canvas = document.querySelector('#scene');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: false });
  if (!gl) {
    console.error('WebGL을 사용할 수 없습니다. 브라우저의 그래픽 가속 설정을 확인하세요.');
    throw new Error('WebGL unavailable');
  }

  // 셰이더 컴파일 및 오류 검사
  function compileShader(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error('GLSL 컴파일 오류: ' + gl.getShaderInfoLog(shader));
    }
    return shader;
  }
  const program = gl.createProgram();
  gl.attachShader(program, compileShader(gl.VERTEX_SHADER, vertex));
  gl.attachShader(program, compileShader(gl.FRAGMENT_SHADER, fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const slot = {
    position: gl.getAttribLocation(program, 'aPosition'),
    normal: gl.getAttribLocation(program, 'aNormal'),
    vp: gl.getUniformLocation(program, 'uViewProjection'),
    worldPos: gl.getUniformLocation(program, 'uPosition'),
    scale: gl.getUniformLocation(program, 'uScale'),
    color: gl.getUniformLocation(program, 'uColor'),
    light: gl.getUniformLocation(program, 'uLightDirection'),
    camera: gl.getUniformLocation(program, 'uCameraPosition'),
    alpha: gl.getUniformLocation(program, 'uAlpha'),
    emission: gl.getUniformLocation(program, 'uEmission'),
    specularStrength: gl.getUniformLocation(program, 'uSpecularStrength')
  };
  // GPU 버퍼 생성
  function createMesh(points, normals, indices) {
    const pointBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pointBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);

    const normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(normals), gl.STATIC_DRAW);

    const indexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);

    return { pointBuffer, normalBuffer, indexBuffer, count: indices.length };
  }
  // 정육면체 메시
  function cube() {
    const faces = [
      [[0,0,1],[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]],
      [[0,0,-1],[.5,-.5,-.5],[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5]],
      [[1,0,0],[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]],
      [[-1,0,0],[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]],
      [[0,1,0],[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]],
      [[0,-1,0],[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]]
    ];
    const points=[],normals=[],indices=[];
    faces.forEach((f,k)=>{ for(let j=1;j<=4;j++){points.push(...f[j]);normals.push(...f[0]);} let a=4*k; indices.push(a,a+1,a+2,a,a+2,a+3); });
    return createMesh(points,normals,indices);
  }
  // 구체 메시 및 법선
  function sphere(lat=20, lon=28) {
    const points=[],normals=[],indices=[];
    for(let y=0;y<=lat;y++) {
      const phi=y*Math.PI/lat;
      for(let x=0;x<=lon;x++) {
        const theta=x*2*Math.PI/lon;
        const v=[Math.sin(phi)*Math.cos(theta),Math.cos(phi),Math.sin(phi)*Math.sin(theta)];
        points.push(...v); normals.push(...v);
      }
    }
    for(let y=0;y<lat;y++) for(let x=0;x<lon;x++) {
      const a=y*(lon+1)+x, b=a+lon+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
    return createMesh(points,normals,indices);
  }
  // 원기둥 메시
  function cylinder(topRadius=1, bottomRadius=1, segments=28) {
    const points=[],normals=[],indices=[];
    const slope = bottomRadius - topRadius;
    for(let j=0;j<=1;j++) {
      const y=j-.5, radius=j?topRadius:bottomRadius;
      for(let i=0;i<=segments;i++) {
        const a=2*Math.PI*i/segments, c=Math.cos(a),s=Math.sin(a);
        points.push(c*radius,y,s*radius);
        const d=Math.hypot(c,s,slope); normals.push(c/d,slope/d,s/d);
      }
    }
    for(let i=0;i<segments;i++) {
      let a=i,b=i+segments+1;
      indices.push(a,b,a+1,b,b+1,a+1);
    }
    for(const [y,r,ny] of [[-.5,bottomRadius,-1],[.5,topRadius,1]]) {
      const center=points.length/3;
      points.push(0,y,0); normals.push(0,ny,0);
      const start=points.length/3;
      for(let i=0;i<=segments;i++){const a=2*Math.PI*i/segments;points.push(Math.cos(a)*r,y,Math.sin(a)*r);normals.push(0,ny,0);}
      for(let i=0;i<segments;i++) if(ny>0) indices.push(center,start+i,start+i+1); else indices.push(center,start+i+1,start+i);
    }
    return createMesh(points,normals,indices);
  }
  function barrel(segments=24) {
    const points=[],normals=[],indices=[];
    for (let j=0;j<=1;j++) {
      const x=j-.5;
      for(let i=0;i<=segments;i++) {
        const a=2*Math.PI*i/segments, cy=Math.cos(a), sz=Math.sin(a);
        points.push(x,cy,sz);
        normals.push(0,cy,sz);
      }
    }
    for(let i=0;i<segments;i++) {
      const a=i,b=i+segments+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
    // 원기둥 양쪽 단면
    for(const [x,nx] of [[-.5,-1],[.5,1]]) {
      const center=points.length/3;
      points.push(x,0,0);normals.push(nx,0,0);
      const first=points.length/3;
      for(let i=0;i<=segments;i++) {
        const a=2*Math.PI*i/segments;
        points.push(x,Math.cos(a),Math.sin(a));normals.push(nx,0,0);
      }
      for(let i=0;i<segments;i++) {
        if(nx>0)indices.push(center,first+i,first+i+1);
        else indices.push(center,first+i+1,first+i);
      }
    }
    return createMesh(points,normals,indices);
  }
  const meshes={cube:cube(),sphere:sphere(),cylinder:cylinder(),barrel:barrel()};
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform3fv(slot.light, new Float32Array([-.35,.85,.6]));

  const camera=[0,15.0,11.5]; // 고정 카메라 좌표
  function sub(a,b){return a.map((v,i)=>v-b[i]);}
  function dot(a,b){return a[0]*b[0]+a[1]*b[1]+a[2]*b[2];}
  function cross(a,b){return [a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];}
  function norm(a){const s=Math.hypot(...a)||1;return a.map(v=>v/s);}
  // 관측 행렬
  function lookAt(eye,at,up){
    const z=norm(sub(eye,at)),x=norm(cross(up,z)),y=cross(z,x);
    return [x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-dot(x,eye),-dot(y,eye),-dot(z,eye),1];
  }
  // 원근 투영 행렬
  function perspective(fovy,aspect,near,far){
    const f=1/Math.tan(fovy/2),d=1/(near-far);
    return [f/aspect,0,0,0,0,f,0,0,0,0,(far+near)*d,-1,0,0,2*far*near*d,0];
  }
  function multiply(a,b){
    const out=new Array(16).fill(0);
    for(let c=0;c<4;c++) for(let r=0;r<4;r++) for(let k=0;k<4;k++) out[c*4+r]+=a[k*4+r]*b[c*4+k];
    return out;
  }
  let matrix;
  // 뷰포트 및 카메라 갱신
  function resize(){
    const ratio=Math.min(window.devicePixelRatio||1,2);
    const width=Math.max(1,Math.floor(canvas.clientWidth*ratio));
    const height=Math.max(1,Math.floor(canvas.clientHeight*ratio));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    gl.viewport(0,0,width,height);
    const view=lookAt(camera,[0,.65,0],[0,1,0]);
    const fov=(canvas.clientWidth<650?70:33)*Math.PI/180;
    const projection=perspective(fov,width/height,.1,100);
    matrix=multiply(projection,view);
    gl.uniformMatrix4fv(slot.vp,false,new Float32Array(matrix));
    gl.uniform3fv(slot.camera,new Float32Array(camera));
  }
  // HP 표시 좌표 변환
  function positionTargetHud(){
    const x=targetX, y=2.53, z=0; // 표적 위 HP 좌표
    const clipX=matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12];
    const clipY=matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13];
    const clipW=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];
    if(clipW<=0){hud.style.display='none';return;}
    hud.style.display='block';
    hud.style.left=((clipX/clipW*.5+.5)*canvas.clientWidth)+'px';
    hud.style.top=((.5-clipY/clipW*.5)*canvas.clientHeight)+'px';
  }
  window.addEventListener('resize',resize);

  function rgb(hex){return [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);}
  // 객체 렌더링
  function draw(shape, point, size, color, alpha=1, glow=0, shine=.20) {
    const mesh=meshes[shape];
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.pointBuffer);
    gl.enableVertexAttribArray(slot.position);
    gl.vertexAttribPointer(slot.position,3,gl.FLOAT,false,0,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.normalBuffer);
    gl.enableVertexAttribArray(slot.normal);
    gl.vertexAttribPointer(slot.normal,3,gl.FLOAT,false,0,0);
    gl.uniform3fv(slot.worldPos,new Float32Array(point));
    gl.uniform3fv(slot.scale,new Float32Array(size));
    gl.uniform3fv(slot.color,new Float32Array(color));
    gl.uniform1f(slot.alpha,alpha);
    gl.uniform1f(slot.emission,glow);
    gl.uniform1f(slot.specularStrength,shine);
    if(alpha<1)gl.depthMask(false);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,mesh.indexBuffer);
    gl.drawElements(gl.TRIANGLES,mesh.count,gl.UNSIGNED_SHORT,0);
    if(alpha<1)gl.depthMask(true);
  }
  const palette={
    floor:rgb('#C3EAA8'),edge:rgb('#9CCF86'),
    pad:rgb('#b5b69e'),padTop:rgb('#e0dfc6'),
    launcherBody:rgb('#B895D8'),launcherBase:rgb('#9693A6'),
    launcherBarrel:rgb('#A8A8B9'),launcherRim:rgb('#B8B8C5'),launcherMuzzle:rgb('#535363'),
    wood:rgb('#a78559'),
    hit:rgb('#ee987c'),shadow:rgb('#91BF80')
  };
  const gunX=-3.1,targetX=3.1; // 발사 장치 및 표적 좌표
  function drawGround(){
    draw('cube',[0,-.24,0],[12,.36,7.8],palette.floor);
    draw('cube',[0,-.045,-3.91],[12.1,.085,.12],palette.edge);
    draw('cube',[0,-.045,3.91],[12.1,.085,.12],palette.edge);
    draw('cube',[-6.03,-.045,0],[.12,.085,8],palette.edge);
    draw('cube',[6.03,-.045,0],[.12,.085,8],palette.edge);
    // 발사 장치 받침대
    draw('cylinder',[gunX,.095,0],[1.00,.20,1.00],palette.launcherBase);
    // 표적 받침대 및 바닥 음영
    draw('sphere',[targetX,-.045,.1],[.92,.025,.74],palette.shadow,.7);
    draw('cylinder',[targetX,.005,0],[1.05,.16,1.05],palette.pad);
    draw('cylinder',[targetX,.095,0],[.92,.035,.92],palette.padTop);
  }
  const muzzleX=gunX+1.49;
  const muzzleY=1.22;
  function drawGun(){
    const x=gunX;
    draw('cube',[x-.08,.88,0],[1.08,1.16,1.02],palette.launcherBody);
    draw('barrel',[x+.86,muzzleY,0],[1.22,.25,.25],palette.launcherBarrel);
    // 발사구 앞면
    draw('barrel',[muzzleX,muzzleY,0],[.055,.275,.275],palette.launcherRim);
    draw('barrel',[muzzleX+.033,muzzleY,0],[.008,.19,.19],palette.launcherMuzzle);
  }
  function drawTarget(flash){
    // 피격 상태별 표적 색상
    const x=targetX;
    const plate=flash>0?palette.hit:palette.wood;
    draw('cylinder',[x,.73,0],[.12,1.36,.12],palette.wood);
    draw('cube',[x,1.49,0],[1.08,1.03,.15],plate);
    draw('cube',[x,1.49,.089],[.88,.84,.03],rgb('#FFFFFF'),1,.15);
  }

  const colorPicker=document.querySelector('#color');
  const hex=document.querySelector('#hex');
  const sizeValue=document.querySelector('#sizeValue');
  const speedValue=document.querySelector('#speedValue');
  const sizeSlider=document.querySelector('#size');
  const speedSlider=document.querySelector('#speed');
  const hud=document.querySelector('#hud');
  const hpValue=document.querySelector('#hpValue');
  const hpBar=document.querySelector('#hpBar');
  function updateLabels(){
    hex.textContent=colorPicker.value.toUpperCase();
    sizeValue.textContent=sizeSlider.value;
    speedValue.textContent=speedSlider.value;
}
  for(const el of [colorPicker,sizeSlider,speedSlider])el.addEventListener('input',updateLabels);
  updateLabels();
  const MAX_HP=1000;
  let hp=MAX_HP,ball=null,hitTime=-1000,shotTime=-1000;
  function setHP(next){
    hp=Math.max(0,Math.min(MAX_HP,next));
    hpValue.textContent=`${hp} / ${MAX_HP}`;
    hpBar.style.width=(hp/MAX_HP*100)+'%';
  }
  // 발사 조건 및 발사체 생성
  function fire(){
    if(hp<=0 || ball)return;
    const now=performance.now()/1000;
    if(now-shotTime<.18)return;
    shotTime=now;
    // 크기 단계 및 반지름 변환
    const level=Number(sizeSlider.value);
    const radius=0.15+(level-1)*(0.40/9);
    ball={x:muzzleX+.08,y:muzzleY,z:0,size:radius,speed:Number(speedSlider.value),color:rgb(colorPicker.value)};
  }
  function reset(){
    ball=null;hitTime=-1000;setHP(MAX_HP);}
  document.querySelector('#fire').addEventListener('click',fire);
  document.querySelector('#reset').addEventListener('click',reset);
  document.addEventListener('keydown',e=>{
    if(e.code==='Space'&&!e.repeat&&document.activeElement.tagName!=='INPUT'&&document.activeElement.tagName!=='BUTTON'){
      e.preventDefault();fire();}});
  // 발사체 이동 및 거리 충돌 판정
  function update(dt,now){
    if(ball){
      ball.x+=ball.speed*dt;
      const dx=targetX-ball.x,dy=1.48-ball.y,dz=-ball.z;
      if(Math.hypot(dx,dy,dz)<.55+ball.size){
        ball=null;hitTime=now;setHP(hp-20);
      }else if(ball.x>7){ball=null;}}}
  let prevTime=0;

  // 프레임 갱신 및 장면 렌더링
  function render(timestamp){
    const now=timestamp/1000;
    const dt=Math.min(prevTime?(now-prevTime):0,.05);
    prevTime=now;
    resize();
    positionTargetHud();
    update(dt,now);
    gl.clearColor(.81,.93,.99,1);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    drawGround();
    drawGun();
    const elapsed=now-hitTime;
    drawTarget(elapsed<.28);
    if(ball){
      // 발사체 반사광 강도
      draw('sphere',[ball.x,ball.y,ball.z],[ball.size,ball.size,ball.size],ball.color,1,0,0.035);}
    requestAnimationFrame(render);}
  requestAnimationFrame(render);