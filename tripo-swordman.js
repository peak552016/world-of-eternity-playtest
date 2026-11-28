import * as T from './vendor/three.module.min.js';
import {GLTFLoader} from './vendor/GLTFLoader.js';
import {palettes} from './appearance.js';

let source;
export const isTripoSwordman = profile => profile.job === 'Swordman' && profile.gender === 'female';

function loadSource(){
  if (!source) source = new GLTFLoader().loadAsync(new URL('./art/swordman-female-tripo.glb', import.meta.url).href)
    .then(gltf => gltf.scene.getObjectByProperty('isMesh', true))
    .catch(error => { source = null; throw error; });
  return source;
}

function celMaterial(map, profile){
  const shades = new T.DataTexture(new Uint8Array([104, 148, 198, 243]), 4, 1, T.RedFormat);
  shades.minFilter = shades.magFilter = T.NearestFilter;
  shades.needsUpdate = true;
  const material = new T.MeshToonMaterial({map, gradientMap:shades});
  // Classify pigments in bind space so the features stay attached as the head turns.
  material.onBeforeCompile = shader => {
    for (const field of ['hair','skin','eyes','lips']){
      const choice = profile[field] || 0;
      shader.uniforms[field+'Ink'] = {value:new T.Vector4(...new T.Color(palettes[field][choice]).toArray(), choice ? 1 : 0)};
    }
    shader.vertexShader = 'varying vec3 bindPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n bindPoint = position;');
    shader.fragmentShader = 'varying vec3 bindPoint; uniform vec4 hairInk, skinInk, eyesInk, lipsInk;\n'+shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      vec3 paint = diffuseColor.rgb;
      float value = dot(paint, vec3(.25,.6,.15));
      vec4 dye = vec4(0.); float mid = 1.;
      if(bindPoint.y > .704) {
        if(bindPoint.z > .055 && paint.g > paint.r*1.20 && paint.g > paint.b*1.12) {dye=eyesInk;mid=.15;}
        else if(bindPoint.z > .075 && abs(bindPoint.x) < .035 && bindPoint.y > .746 && bindPoint.y < .812 && paint.r > 1.7*paint.g && paint.b > .73*paint.g) {dye=lipsInk;mid=.27;}
        else if(bindPoint.z > .005 && paint.r > .31 && paint.g > .14 && paint.g > .39*paint.r && paint.g < .91*paint.r) {dye=skinInk;mid=.49;}
        else if(paint.r > paint.g*1.12 && paint.r < .47 && paint.g > paint.b*1.04 && value > .018) {dye=hairInk;mid=.10;}
      }
      diffuseColor.rgb=mix(paint, dye.rgb * clamp(value/mid,.25,1.8),.83*dye.a);`);
  };
  return material;
}

function makeOutlineGeometry(geometry, width){
  const shell = new T.BufferGeometry();
  const pos = geometry.getAttribute('position').clone(), normal = geometry.getAttribute('normal');
  for (let i=0; i<pos.count; ++i){
    pos.setXYZ(i, pos.getX(i)+normal.getX(i)*width, pos.getY(i)+normal.getY(i)*width, pos.getZ(i)+normal.getZ(i)*width);
  }
  shell.setAttribute('position',pos);
  shell.setAttribute('skinIndex',geometry.getAttribute('skinIndex'));
  shell.setAttribute('skinWeight',geometry.getAttribute('skinWeight'));
  shell.setIndex(geometry.index);
  return shell;
}

export async function createTripoSwordman(profile, options, makeRig, bindWeights, makeMotion, portrait){
  const original = await loadSource();
  const geometry = original.geometry.clone(), material = celMaterial(original.material.map,profile);
  const skin = bindWeights(geometry.getAttribute('position'),profile.job);
  geometry.setAttribute('skinIndex',skin.indices);
  geometry.setAttribute('skinWeight',skin.weights);
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  const group = new T.Group(), mesh = new T.SkinnedMesh(geometry,material);
  group.name='Player'; group.userData.worldActor=true; group.userData.profile='Swordman-female';
  group.userData.tripo=true; mesh.name='Tripo Swordman';
  const bones=makeRig(), skeleton=new T.Skeleton(bones);
  mesh.add(bones[0]); mesh.bind(skeleton);
  const ink = new T.MeshBasicMaterial({color:0x382732,side:T.BackSide});
  // Put the shell behind the painted face. Only its rim should show on the eyes and hair.
  ink.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      mvPosition.z -= .022 * length(modelViewMatrix[1].xyz);
      gl_Position = projectionMatrix * mvPosition;`);
  };
  const outline = new T.SkinnedMesh(makeOutlineGeometry(geometry, options.preview ? .0038 : .008),ink);
  outline.name='Swordman ink'; outline.bind(skeleton,mesh.bindMatrix);
  mesh.add(outline); mesh.frustumCulled=outline.frustumCulled=false;
  const height=options.height||1.98;
  mesh.scale.setScalar(height); group.add(mesh);
  const pose=makeMotion(profile,bones,material,null,0);
  const head=skeleton.getBoneByName('head');
  function tick(dt,state){
    pose(dt,state);
    // Give the world pose a raised eyeline while preserving authored turns and hit reactions.
    if(!options.preview)head.rotation.x-=.24;
  }
  tick(0);
  let hud, released=false;
  return {group,height,tick,get portraitSource(){return hud ??= portrait(mesh,height);},
    dispose(){
      if(released)return;
      released=true;
      group.removeFromParent(); geometry.dispose(); outline.geometry.dispose(); ink.dispose();
      material.gradientMap.dispose(); material.dispose(); skeleton.dispose();
    }
  };
}
