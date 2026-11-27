// Both the character preview and the walking poses use the same palette masks.
import {looks} from "./jobs.js";
export const palettes = Object.freeze({
  hair: ["#382f39", "#a85d38", "#8d9fbc"],
  skin: ["#f6c4a2", "#bd825e", "#855941"],
  eyes: ["#493e39", "#439d97", "#a575c0"],
  lips: ["#c98478", "#aa505f", "#91516e"],
});

const fields = ["hair", "skin", "eyes", "lips"];
const regionId = [40, 100, 160, 220];
const baseImages = new Map();
const art = new URL("./art/", import.meta.url);

async function pixels(file) {
  const image = new Image();
  image.src = new URL(file, art).href;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(image, 0, 0);
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

function getBase(gender) {
  if (!baseImages.has(gender)) {
    const loading = Promise.all([pixels(gender + ".webp"), pixels(gender + "-regions.png")])
      .catch(error => { if(baseImages.get(gender)===loading) baseImages.delete(gender); throw error; });
    baseImages.set(gender, loading);
    if(baseImages.size>2) baseImages.delete(baseImages.keys().next().value);
  }
  return baseImages.get(gender);
}

export async function getTurntableRegions(profile){
  const [,regions]=await getBase("turntable/"+profile.job+"-"+profile.gender);
  return regions;
}

export async function makeAtlas(profile = {}, walking = false, turntable = false) {
  const gender = profile.gender === "female" ? "female" : "male";
  const job=Object.hasOwn(looks,profile.job) ? profile.job : 'Novice';
  const folder = turntable === 'creator' ? 'creator/' : turntable === 'poses' ? 'poses/' : turntable ? 'turntable/' : 'jobs/';
  const [source, regions] = await getBase(folder+job+'-'+gender);
  const canvas = document.createElement("canvas");
  canvas.width = walking || turntable ? source.width : source.width / 5;
  canvas.height = walking || turntable ? source.height : source.height / 5;
  const ctx = canvas.getContext("2d");
  const result = ctx.createImageData(canvas.width, canvas.height);
  const data = result.data;
  const stride=source.width*4, rowBytes=canvas.width*4;
  if(walking || turntable) data.set(source.data);
  else for(let y=0;y<canvas.height;y++)
    data.set(source.data.subarray(y*stride,y*stride+rowBytes),y*rowBytes);

  // An unselected channel retains every painted pixel of the original.
  const tints = [];
  const polished=turntable==='creator';
  for (let k = 0; k < fields.length; k++) {
    const field = fields[k];
    const index = Number(profile[field]);
    if (!Number.isInteger(index) || index < 1 || index >= palettes[field].length) continue;
    const hex = palettes[field][index].slice(1);
    const rgb=[0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16));
    tints[regionId[k]] = {
      rgb, luma:.25*rgb[0]+.59*rgb[1]+.16*rgb[2], preserveLight:[.78,.28,.65,.45][k],
      mid: [55, 192, 68, 125][k],
      mix: [0.87, 0.92, 0.96, 0.60][k],
    };
  }
  if (tints.length) {
    for (let i = 0; i < data.length; i += 4) {
      const sourceIndex=(walking || turntable)?i:Math.floor(i/rowBytes)*stride+i%rowBytes;
      const tint = tints[regions.data[sourceIndex]];
      if (!tint || !data[i + 3]) continue;
      const light = 0.25 * data[i] + 0.59 * data[i + 1] + 0.16 * data[i + 2];
      const shade = Math.min(1.6, Math.pow(light / tint.mid, 0.86));
      const coverage=polished?regions.data[sourceIndex+1]/255:1;
      const amount = coverage * tint.mix * Math.min(1, light / 30);
      // Dye changes pigment; keep the dark ink and metal-like glints from the painting.
      const shadeFactor=polished?shade+(Math.min(1.9,light/Math.max(1,tint.luma))-shade)*tint.preserveLight:shade;
      for (let c = 0; c < 3; c++) {
        data[i + c] += (tint.rgb[c] * shadeFactor - data[i + c]) * amount;
      }
    }
  }
  ctx.putImageData(result, 0, 0);
  if(walking || turntable) return canvas;
  const preview=document.createElement('canvas');
  preview.width=320;preview.height=420;
  preview.getContext('2d').drawImage(canvas,0,0,192,252,0,0,320,420);
  return preview;
}
