// 考区（卷型）元数据（前端）：注册/设置展示、试卷结构、六维地理素养权重、省份映射
export type RegionId = 'xkb' | 'bj' | 'tj' | 'sh';

export interface StructureRow { name: string; score: string; note?: string }
export type SkillKey = 'quyu' | 'zonghe' | 'renren' | 'shijian' | 'tubiao' | 'biaoda';
export interface RegionInfo {
  id: RegionId;
  label: string;
  full: string;
  registerSub: string;
  structure: StructureRow[];
  structureShort: string;
  features: string[];
  examTip: string;
  reciteNote: string;
  writingNote: string;
  weights: Record<SkillKey, number>;
}

export const REGION_LIST: RegionInfo[] = [
  {
    id: 'xkb', label: '新课标卷', full: '新课标卷（全国卷）',
    registerSub: '选择 16 题 48 分 · 非选择 3 题 52 分',
    structure: [
      { name: '选择题', score: '48 分', note: '16 题 × 3 分，图表题占比高，覆盖自然地理、人文地理与区域地理' },
      { name: '非选择题', score: '52 分', note: '3 道综合题：自然地理过程、人文区位与区域综合，小问层层递进' },
    ],
    structureShort: '选择题 16 题 48 分 + 非选择题 3 题 52 分',
    features: ['选择题 16 题 48 分是基本盘', '真实区域情境 + 图表材料，重信息获取', '综合题常“小问递进”，重过程、成因与措施', '常考地貌演化、气候水文、农业粮食、产业转移、新能源与区域协调'],
    examTip: '选择题稳分，综合题按“特征—原因—影响—措施”模板分点作答',
    reciteNote: '选择 16 题 48 分 + 非选择 52 分；综合题重过程、成因与综合思维',
    writingNote: '综合题按点给分：维度全、扣材料、术语准、分点清晰',
    weights: { quyu: 0.18, zonghe: 0.24, renren: 0.14, shijian: 0.12, tubiao: 0.16, biaoda: 0.16 },
  },
  {
    id: 'bj', label: '北京卷', full: '北京卷（自主命题）',
    registerSub: '选择 15 题 45 分 · 非选择 55 分',
    structure: [
      { name: '选择题', score: '45 分', note: '15 题 × 3 分，材料新颖、图表多，常联系北京与京津冀' },
      { name: '非选择题', score: '55 分', note: '长材料阅读、图文互证、开放性探究与建议' },
    ],
    structureShort: '选择题 15 题 45 分 + 非选择题 55 分',
    features: ['选择题 15 题 45 分', '非选择题 55 分，长材料、多图、多信息点', '答案强调“论从材料出”，开放性建议题常见', '常联系京津冀协同、生态涵养、城市更新与双碳'],
    examTip: '先看设问再分层读材料；开放题“观点 + 依据 + 具体建议”',
    reciteNote: '选择题 15 题 45 分；非选择题 55 分重长材料与开放性探究',
    writingNote: '开放性建议：亮观点、摆论据（来自材料）、提可操作建议',
    weights: { quyu: 0.18, zonghe: 0.22, renren: 0.14, shijian: 0.16, tubiao: 0.14, biaoda: 0.16 },
  },
  {
    id: 'tj', label: '天津卷', full: '天津卷（自主命题）',
    registerSub: '选择 15 题 45 分 · 非选择 55 分',
    structure: [
      { name: '选择题', score: '45 分', note: '15 题 × 3 分，常以新情境、新材料切入' },
      { name: '非选择题', score: '55 分', note: '新情境材料，多小问层层递进（特征—原因—影响—措施）' },
    ],
    structureShort: '选择题 15 题 45 分 + 非选择题 55 分',
    features: ['选择题 15 题 45 分', '非选择题 55 分，新材料新情境切入', '落点仍在课本主干与区域特征', '多小问层层递进，重知识迁移'],
    examTip: '把新情境“翻译”成熟悉的地理模型，再按题型模板作答',
    reciteNote: '选择题 15 题 45 分；非选择题 55 分重新情境与知识迁移',
    writingNote: '新情境综合题：先定区域与要素，再调用原理，评价要辩证分点',
    weights: { quyu: 0.18, zonghe: 0.24, renren: 0.14, shijian: 0.12, tubiao: 0.14, biaoda: 0.18 },
  },
  {
    id: 'sh', label: '上海卷', full: '上海卷（自主命题）',
    registerSub: '选择题约 40 分 + 综合分析约 60 分',
    structure: [
      { name: '选择题', score: '约 40 分', note: '重图表理解、逻辑推断与区域认知' },
      { name: '综合分析题', score: '约 60 分', note: '多则材料，考综合思维、辩证评价与时事地理' },
    ],
    structureShort: '选择题约 40 分 + 综合分析题约 60 分',
    features: ['选择题约 40 分', '综合分析约 60 分，重综合思维与论证', '常联系时事与国家战略：双碳、城市群、粮食安全、一带一路', '强调“概括—分析—评价—建议”的层次'],
    examTip: '综合分析题按“是什么—为什么—怎么样—怎么办”推进',
    reciteNote: '选择题约 40 分；综合分析约 60 分重综合思维与时事地理',
    writingNote: '综合分析：概括事实、分析原因、辩证评价、提出建议',
    weights: { quyu: 0.16, zonghe: 0.24, renren: 0.16, shijian: 0.12, tubiao: 0.12, biaoda: 0.20 },
  },
];

export const REGION_IDS: RegionId[] = REGION_LIST.map((r) => r.id);

export function regionInfo(id?: string): RegionInfo {
  return REGION_LIST.find((r) => r.id === id) || REGION_LIST[0];
}

/** 省份 → 默认卷型（参考 2025–2026 年：北京/天津/上海自主命题，其余按新课标卷预填） */
export interface ProvinceInfo { id: string; label: string; region: RegionId }
export const PROVINCE_LIST: ProvinceInfo[] = [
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

export function provinceLabel(id?: string): string {
  return PROVINCE_LIST.find((p) => p.id === id)?.label || '';
}
export function regionLabelWithProvince(region?: string, province?: string): string {
  const prov = provinceLabel(province);
  const base = regionInfo(region).label;
  return prov ? `${prov} · ${base}` : base;
}
