// 考区（卷型）元数据（服务端）：试卷结构、六维地理素养权重、每日一练组卷桶、专属题组
export const REGIONS = ['xkb', 'bj', 'tj', 'sh'];

export const REGION_META = {
  xkb: {
    label: '新课标卷', full: '新课标卷（全国卷）', order: 1,
    structureText: '选择题 16 题 48 分 + 非选择题 3 题 52 分（自然地理 + 人文地理 + 区域综合）',
    reciteNote: '选择题 16 题 48 分重图表与区域判断；非选择题 52 分常“小问递进”，重过程、成因与综合思维',
    weights: { quyu: 0.18, zonghe: 0.24, renren: 0.14, shijian: 0.12, tubiao: 0.16, biaoda: 0.16 },
    buckets: [['pb-choice-chart', 2], ['pb-choice-trap', 1], ['pb-comp-location', 1], ['pb-comp-cause', 1], ['pb-comp-effect', 1], ['pb-comp-measure', 1], ['pb-comp-process', 1], ['pb-comp-compare', 1], ['pb-earth-motion', 1]],
  },
  bj: {
    label: '北京卷', full: '北京卷（自主命题）', order: 2,
    structureText: '选择题 15 题 45 分 + 非选择题 55 分（长材料 + 图表 + 开放性探究）',
    reciteNote: '选择题 15 题 45 分；非选择题重长材料阅读、图文互证与开放性建议，答案强调“论从材料出”',
    weights: { quyu: 0.18, zonghe: 0.22, renren: 0.14, shijian: 0.16, tubiao: 0.14, biaoda: 0.16 },
    buckets: [['pb-choice-chart', 2], ['pb-isoline', 1], ['pb-comp-location', 1], ['pb-comp-cause', 1], ['pb-comp-compare', 1], ['pb-bj-pattern', 2], ['pb-comp-measure', 1], ['pb-choice-trap', 1]],
  },
  tj: {
    label: '天津卷', full: '天津卷（自主命题）', order: 3,
    structureText: '选择题 15 题 45 分 + 非选择题 55 分（新情境 + 综合题递进）',
    reciteNote: '选择题 15 题 45 分；非选择题常以新情境、新材料切入，多小问层层递进，落点仍在主干知识',
    weights: { quyu: 0.18, zonghe: 0.24, renren: 0.14, shijian: 0.12, tubiao: 0.14, biaoda: 0.18 },
    buckets: [['pb-choice-chart', 2], ['pb-choice-trap', 1], ['pb-comp-cause', 1], ['pb-comp-effect', 1], ['pb-comp-process', 1], ['pb-tj-pattern', 2], ['pb-comp-location', 1], ['pb-isoline', 1]],
  },
  sh: {
    label: '上海卷', full: '上海卷（自主命题）', order: 4,
    structureText: '选择题约 40 分 + 综合分析题约 60 分（综合思维与时事地理）',
    reciteNote: '选择题约 40 分；综合分析题约 60 分，强调概括事实、分析原因、辩证评价与提出建议',
    weights: { quyu: 0.16, zonghe: 0.24, renren: 0.16, shijian: 0.12, tubiao: 0.12, biaoda: 0.20 },
    buckets: [['pb-choice-chart', 2], ['pb-comp-effect', 1], ['pb-comp-measure', 1], ['pb-comp-compare', 1], ['pb-comp-process', 1], ['pb-sh-pattern', 2], ['pb-choice-trap', 1], ['pb-comp-cause', 1]],
  },
};

/** 各省份默认卷型（参考 2025–2026 年：北京/天津/上海自主命题，其余按新课标卷预填，可手动修改） */
export const PROVINCES = [
  { id: 'beijing', label: '北京', region: 'bj' }, { id: 'tianjin', label: '天津', region: 'tj' }, { id: 'shanghai', label: '上海', region: 'sh' },
  { id: 'hebei', label: '河北', region: 'xkb' }, { id: 'shandong', label: '山东', region: 'xkb' }, { id: 'jiangsu', label: '江苏', region: 'xkb' },
  { id: 'zhejiang', label: '浙江', region: 'xkb' }, { id: 'anhui', label: '安徽', region: 'xkb' }, { id: 'fujian', label: '福建', region: 'xkb' },
  { id: 'jiangxi', label: '江西', region: 'xkb' }, { id: 'henan', label: '河南', region: 'xkb' }, { id: 'hubei', label: '湖北', region: 'xkb' },
  { id: 'hunan', label: '湖南', region: 'xkb' }, { id: 'guangdong', label: '广东', region: 'xkb' }, { id: 'shanxi', label: '山西', region: 'xkb' },
  { id: 'liaoning', label: '辽宁', region: 'xkb' }, { id: 'jilin', label: '吉林', region: 'xkb' }, { id: 'heilongjiang', label: '黑龙江', region: 'xkb' },
  { id: 'guangxi', label: '广西', region: 'xkb' }, { id: 'hainan', label: '海南', region: 'xkb' }, { id: 'chongqing', label: '重庆', region: 'xkb' },
  { id: 'sichuan', label: '四川', region: 'xkb' }, { id: 'guizhou', label: '贵州', region: 'xkb' }, { id: 'yunnan', label: '云南', region: 'xkb' },
  { id: 'shaanxi', label: '陕西', region: 'xkb' }, { id: 'gansu', label: '甘肃', region: 'xkb' }, { id: 'qinghai', label: '青海', region: 'xkb' },
  { id: 'neimenggu', label: '内蒙古', region: 'xkb' }, { id: 'ningxia', label: '宁夏', region: 'xkb' }, { id: 'xinjiang', label: '新疆', region: 'xkb' },
  { id: 'xizang', label: '西藏', region: 'xkb' },
];

/** 各卷型专属题组（其他卷型账号不可见） */
export const EXCLUSIVE_SETS = {
  xkb: ['pb-xkb-pattern'],
  bj: ['pb-bj-pattern'],
  tj: ['pb-tj-pattern'],
  sh: ['pb-sh-pattern'],
};

export function normalizeRegion(r) { return REGIONS.includes(r) ? r : 'xkb'; }
export function regionMeta(r) { return REGION_META[normalizeRegion(r)]; }
export function regionLabel(r) { return regionMeta(r).label; }
export function provinceById(id) { return PROVINCES.find((p) => p.id === id) || null; }
export function defaultRegionOfProvince(provinceId) { return provinceById(provinceId)?.region || ''; }
export function regionWeights(r) { return regionMeta(r).weights; }

export function allowedSetIds(region, allSetIds = []) {
  const reg = normalizeRegion(region);
  const exclusive = new Set(Object.values(EXCLUSIVE_SETS).flat());
  return allSetIds.filter((id) => !exclusive.has(id) || EXCLUSIVE_SETS[reg].includes(id));
}
export function setAllowedForRegion(setId, region) {
  const reg = normalizeRegion(region);
  const exclusive = Object.values(EXCLUSIVE_SETS).flat();
  if (!exclusive.includes(setId)) return true;
  return EXCLUSIVE_SETS[reg].includes(setId);
}
export function setOwnerRegion(setId) {
  for (const [reg, list] of Object.entries(EXCLUSIVE_SETS)) if (list.includes(setId)) return reg;
  return '';
}
