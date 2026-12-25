// Who is in the sky, and what they carry. Ranges in metres, speeds in metres a second.
export const TYPES = {
  f14: { name: 'F-14', side: 'blue', model: 'f14', vmax: 520, cruise: 240, g: 6.5, see: 150e3, eyes: 130e3, arms: { aim54: 2, aim7: 2, aim9: 2 }, gun: 1, size: 19 },
  a6: { name: 'A-6', side: 'blue', model: 'a6', vmax: 260, cruise: 220, g: 4, see: 130e3, size: 17 },
  e2: { name: 'E-2', side: 'blue', model: 'e2', vmax: 150, cruise: 135, g: 2, see: 200e3, size: 17 },
  bear: { name: 'Tu-95 BEAR', side: 'red', model: 'bear', vmax: 230, cruise: 200, g: 2, see: 230e3, hp: 2, size: 46, bomber: true },
  badger: { name: 'Tu-16 BADGER', side: 'red', model: 'badger', vmax: 265, cruise: 230, g: 2.5, see: 210e3, size: 35, bomber: true, asm: 'kelt', load: 2, launch: 85e3 },
  blinder: { name: 'Tu-22 BLINDER', side: 'red', model: 'blinder', vmax: 420, cruise: 270, g: 3, see: 200e3, size: 42, bomber: true, asm: 'kitchen', load: 1, launch: 75e3 },
  backfire: { name: 'Tu-22M BACKFIRE', side: 'red', model: 'backfire', vmax: 520, cruise: 330, g: 3.5, see: 200e3, size: 42, bomber: true, asm: 'kitchen', load: 1, launch: 95e3 },
  mig23: { name: 'MiG-23 FLOGGER', side: 'red', model: 'mig23', vmax: 520, cruise: 250, g: 5.5, see: 125e3, eyes: 55e3, arms: { r23: 2, r60: 2 }, gun: 1, size: 17 },
  mig25: { name: 'MiG-25 FOXBAT', side: 'red', model: 'mig25', vmax: 760, cruise: 320, g: 4, see: 170e3, eyes: 75e3, arms: { r40: 2 }, size: 24 },
  mig31: { name: 'MiG-31 FOXHOUND', side: 'red', model: 'mig25', vmax: 700, cruise: 300, g: 4.5, see: 165e3, eyes: 140e3, arms: { r33: 2, r60: 2 }, gun: 1, size: 23 },
  su27: { name: 'Su-27 FLANKER', side: 'red', model: 'su27', vmax: 600, cruise: 260, g: 7.5, see: 145e3, eyes: 95e3, arms: { r27: 4, r73: 2 }, gun: 1, size: 22 },
  drone: { name: 'BQM-34 DRONE', side: 'red', model: 'drone', vmax: 300, cruise: 230, g: 4, see: 140e3, size: 7 },
  liner: { name: 'AIRLINER', side: 'white', model: 'liner', vmax: 250, cruise: 235, g: 1.5, see: 210e3, size: 47 },
  kelt: { name: 'AS-5 KELT', side: 'red', model: 'asm', vmax: 330, cruise: 320, g: 3, see: 120e3, size: 9, asmile: true },
  kitchen: { name: 'AS-4 KITCHEN', side: 'red', model: 'asm', vmax: 850, cruise: 850, g: 3, see: 110e3, size: 11, asmile: true },
};
// burn is seconds of motor, push its acceleration, k its drag, turn its best g, fuse its reach, pk its odds.
export const SHOTS = {
  aim54: { name: 'AIM-54', tag: 'PH', seek: 'data', burn: 29, push: 38, k: 1.5e-5, turn: 18, fuse: 22, pk: .88, life: 190, max: 150e3, min: 3500, active: 18e3, size: 4 },
  aim7: { name: 'AIM-7', tag: 'SP', seek: 'semi', burn: 11, push: 72, k: 4.2e-5, turn: 25, fuse: 14, pk: .74, life: 60, max: 38e3, min: 1200, size: 3.6 },
  aim9: { name: 'AIM-9', tag: 'SW', seek: 'heat', burn: 5, push: 140, k: 9e-5, turn: 32, fuse: 9, pk: .82, life: 30, max: 9500, min: 400, size: 2.8 },
  sm2: { name: 'SM-2', tag: 'SM', seek: 'free', burn: 14, push: 90, k: 3e-5, turn: 45, fuse: 25, pk: .4, life: 60, max: 40e3, min: 0, size: 4.5 },
  r23: { name: 'AA-7 APEX', seek: 'semi', burn: 8, push: 80, k: 5e-5, turn: 20, fuse: 12, pk: .5, life: 50, max: 26e3, min: 2500, size: 4.4 },
  r40: { name: 'AA-6 ACRID', seek: 'semi', burn: 9, push: 90, k: 4e-5, turn: 14, fuse: 16, pk: .5, life: 60, max: 38e3, min: 3500, size: 6 },
  r33: { name: 'AA-9 AMOS', seek: 'semi', burn: 20, push: 48, k: 2e-5, turn: 14, fuse: 18, pk: .6, life: 140, max: 80e3, min: 4000, size: 4.1 },
  r27: { name: 'AA-10 ALAMO', seek: 'semi', burn: 9, push: 82, k: 4e-5, turn: 24, fuse: 14, pk: .62, life: 70, max: 45e3, min: 2000, size: 4 },
  r60: { name: 'AA-8 APHID', seek: 'heat', burn: 3.5, push: 160, k: 1.4e-4, turn: 30, fuse: 7, pk: .55, life: 20, max: 5000, min: 400, size: 2 },
  r73: { name: 'AA-11 ARCHER', seek: 'heat', burn: 5, push: 150, k: 9e-5, turn: 38, fuse: 8, pk: .7, life: 26, max: 9000, min: 300, size: 2.9 },
};
export const LOADS = {
  fleet: { name: 'Fleet Defense', aim54: 6, aim7: 0, aim9: 2 },
  mixed: { name: 'Fleet Defense, mixed', aim54: 4, aim7: 2, aim9: 2 },
  cap: { name: 'MiG CAP', aim54: 2, aim7: 3, aim9: 4 },
  sparrow: { name: 'MiG CAP, no Phoenix', aim54: 0, aim7: 6, aim9: 4 },
  guns: { name: 'Guns only', aim54: 0, aim7: 0, aim9: 0 },
};
