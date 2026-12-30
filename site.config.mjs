/**
 * 站点配置：这里改内容，不用动生成器。
 */

export const site = {
  url: 'https://pd-xuhui.github.io',
  name: 'PD-XuHui',
  // 首页大标题；个人信息后续自己改
  headline: '我把重复做的事，写成 Agent 能照着执行的流程。',
  intro:
    '内容运营出身，把每天重复的判断——合规能不能放、主图能不能交、需求算不算完成——拆成有判据、有输出、可复用的 skill，交给 Agent 执行，我负责定义标准。',
  status: '在整理工作流',
  // 个人介绍 / 联系方式：先留位置，后续填写
  about: {
    paragraphs: [
      '（这里留给你写：你是谁、在做什么、为什么开始把工作流程化。）',
      '（第二段可以写：你的方法论、你关注的问题。）',
    ],
    email: '',
    location: '',
  },
  skillsRepo: 'PD-XuHui/my-skills',
  github: 'https://github.com/PD-XuHui',
};

/**
 * 展示的公开仓库。blurb 就是卡片上的一句话，可随时改。
 * 目前列的是账号下的公开仓库。
 */
export const projects = [
  {
    repo: 'my-skills',
    name: 'my-skills',
    blurb: '我日常在用的 25 个可复用工作流，每个是一份 SKILL.md：写清什么时候用、什么时候不用、怎么判、交什么。',
    tag: 'Skills 库',
    featured: true,
  },
  {
    repo: 'CZhaoYuan-ontent-operation-system-workbench',
    name: '内容运营工作台',
    blurb: '把选题、脚本、投放、复盘串成一条能跑的内容运营流水线。',
    tag: '工作台',
  },
  {
    repo: 'Topic-Search-Expert-ZY',
    name: '选题检索助手',
    blurb: '按赛道把热门话题与竞品内容抓成一份能直接判断的清单，省掉人工刷页面。',
    tag: '检索',
  },
  {
    repo: 'ZY-Information-Flow-operation-assistant',
    name: '信息流投放助手',
    blurb: '信息流素材与脚本的批量化处理，把重复的排版与改写交给脚本。',
    tag: '投放',
  },
  {
    repo: '--ZY',
    name: '早期归档',
    blurb: '早期实验仓库，内容未整理。',
    tag: '归档',
  },
];

/** 首页精选项（从 catalog 里按 name 取） */
export const featuredSkills = [
  'lingwai-compliance-gate',
  'ecom-main-image-pipeline',
  'lingwai-demand-intake',
  'video-transcript-crosscheck',
];

/** 首页展示的工作流文章（对应 content/workflows/*.md 的文件名） */
export const featuredWorkflows = ['compliance-verdict', 'main-image-pipeline', 'from-workspaces-to-skills'];

/** 首页「我怎么工作」三步 */
export const method = [
  {
    step: '01',
    title: '先把重复的活认出来',
    body: '同一件事一个月做三次以上、每次判断标准都差不多，就值得写成流程。标准写不出来的，先不写。',
  },
  {
    step: '02',
    title: '写成一份 SKILL.md',
    body: '固定四段：什么时候用、什么时候不用、步骤、判据。缺「什么时候不用」的，等于没边界，Agent 会到处误触发。',
  },
  {
    step: '03',
    title: '交给 Agent 执行，我审结果',
    body: '重复劳动交给流程，需要拍板的留给人。判据越硬，能交出去的越多。',
  },
];
