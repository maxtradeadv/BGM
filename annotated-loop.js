// Coordinates are sampled from the supplied north-up image (1024 × 1304).
// Each row stores the road point, the position of its printed number, and
// the intermediate vertices toward the next numbered point.
export const annotatedLoop = [
  { no:1, area:'Perumnas · bundaran Kebun Buah', at:[806,143], label:[821,114], via:[[787,146],[750,140]] },
  { no:2, area:'Perumnas · taman sebelum pertigaan', at:[708,132], label:[725,165], via:[[696,170],[677,222],[668,252],[677,268]] },
  { no:3, area:'Novotel · sisi timur', at:[665,288], label:[707,269], via:[[649,285],[634,327]] },
  { no:4, area:'BDAMI · sisi timur', at:[618,371,2.3], label:[651,357], via:[[606,402,1.35],[595,434,.5]] },
  { no:5, area:'Pendekat KIIC · sisi timur', at:[585,470,.35], label:[617,456], via:[[597,482,.45],[576,529,1.1],[554,581,1.55]] },
  { no:6, area:'Arteri dekat tol · sisi timur', at:[556,663,2.3], label:[580,649], via:[[552,694,2.75],[539,741,3],[505,775,2.8],[441,840,2.3],[421,884,1.45]] },
  { no:7, area:'Rolling Hills · pendekat timur', at:[401,944,.45], label:[427,933], via:[[408,974,.20],[391,1011]] },
  { no:8, area:'Rolling Hills · tekukan selatan', at:[379,1047], label:[416,1028], via:[[387,1067],[430,1065],[451,1074],[460,1104]] },
  { no:9, area:'San Diego · simpang sisi timur', at:[460,1145], label:[483,1113], via:[[491,1156],[555,1174],[629,1188],[688,1198]] },
  { no:10, area:'Permata Raya · arah putaran timur', at:[720,1201], label:[723,1167], via:[[739,1196],[748,1191],[756,1206]] },
  { no:11, area:'Permata Raya · putaran timur', at:[754,1218], label:[728,1252], via:[[739,1230],[718,1218],[666,1211],[604,1200],[528,1187]] },
  { no:12, area:'Permata Raya · arah balik barat', at:[459,1163], label:[470,1201], via:[[420,1164],[378,1169],[335,1173],[300,1179]] },
  { no:13, area:'San Diego Hills · sisi selatan', at:[269,1168], label:[273,1192], via:[[253,1143],[254,1113],[270,1091]] },
  { no:14, area:'San Diego Hills · sisi barat', at:[290,1072], label:[243,1071], via:[[321,1067],[348,1062]] },
  { no:15, area:'Rolling Hills · sambungan barat', at:[368,1058], label:[333,1033], via:[[364,1024],[361,991]] },
  { no:16, area:'Rolling Hills · pendekat barat', at:[357,958,.35], label:[332,939], via:[[386,944,.55],[400,906,1.2],[416,861,2]] },
  { no:17, area:'Arteri KIIC · di selatan tol', at:[432,833,2.45], label:[392,834], via:[[455,805,2.65],[477,780,2.9]] },
  { no:18, area:'Arteri KIIC · lintasan bawah MBZ', at:[500,759,3], label:[465,745], via:[[529,734,3.05],[536,695,2.7]] },
  { no:19, area:'Arteri dekat tol · sisi barat', at:[541,644,2.22], label:[503,646], via:[[546,585,1.6],[554,549,1.2]] },
  { no:20, area:'Pendekat KIIC · tikungan barat', at:[572,509,.55], label:[518,517], via:[[582,482,.45],[571,483,.35],[568,470,.35]] },
  { no:21, area:'Pendekat BDAMI · sisi barat', at:[580,439,.6], label:[540,434], via:[[594,404,1.5]] },
  { no:22, area:'BDAMI · sisi barat', at:[606,366,2.3], label:[575,349], via:[[619,328,.65],[632,299]] },
  { no:23, area:'Novotel · sisi barat', at:[638,272], label:[600,271], via:[[645,252],[659,218],[673,180]] },
  { no:24, area:'Novotel · pendekat utara', at:[689,138], label:[641,133], via:[[703,106],[710,82]] },
  { no:25, area:'Perumnas · putaran utara', at:[723,47], label:[681,53], via:[[739,53],[740,58],[730,88]] },
  { no:26, area:'Perumnas · kembali ke timur', at:[719,121], label:[759,87],
    via:[[747,127],[772,132],[794,135],[803,134.5],[808,132],[811,128],[817,126.5],
      [823,127.5],[827,131],[828.5,136.3],[827,141.5],[823,145],[817,146],[811,145]] },
];

export function photoPixel([x,y,elevation=0]) {
  return [255+(x-609)/2.04,145+(y-373)/2.03,elevation];
}

export function markerId(no) {
  return `pano-${String(no).padStart(2,'0')}`;
}
