/**
 * ------------------------------------------------------------------
 * File Name   : cloudProducts.js
 * Module      : 数据层
 * Description : 维护旧版产品大类树，用于派生 IPS 产品数据。
 * Responsibilities :
 *   - 定义产品大类、子分类和具体产品名称。
 *   - 为本地示例 服务提供产品种子数据。
 *   - 保留历史产品分组结构，便于后续迁移。
 *
 * Dependencies :
 *   - 无
 *
 * Future :
 *   - 后续可替换为公司产品主数据或内网产品目录 API。
 *
 * Author      : Ziyuan Huang
 * Project     : Manufacturing Knowledge Workbench
 * ------------------------------------------------------------------
 */

export const productCategories = [
  {
    id: 'cloud',
    name: '云计算-企服',
    children: [
      {
        id: 'basic-cloud',
        name: '基础云',
        products: [
          { id: 'basic-material', name: '基础云售前材料链接汇总' },
          { id: 'gpu-package', name: 'GPU售卖套餐list' },
          { id: 'gpu-spec', name: '各种GPU AI加速卡硬件的详细规格数据Spec' },
          { id: 'gpu-spec-self', name: '各GPU加速卡详细规格（自行整理版）' },
          { id: 'acg-database', name: 'ACG数据库产品' },
          { id: 'database-solution', name: '数据库产品方案汇总' },
          { id: 'cloud-managed-kb', name: '云托管知识库' },
          { id: 'idc-presales', name: 'IDC托管售前材料' },
          { id: 'baige-private', name: '百舸私有化产品材料汇总' },
        ],
      },
      {
        id: 'security',
        name: '安全产品',
        products: [
          { id: 'security-standard-2026', name: '渠电版-安全标品材料及话术2026' },
          { id: 'llm-guard-guide', name: '大模型安全护栏-销售指导书2025.9.01渠道/电销' },
          { id: 'security-hot-products', name: '安全热门商业产品-助售表v2.0（试行版）' },
          { id: 'risk-ip-guide', name: '风险IP销售指导' },
          { id: 'penetration-test', name: '渗透测试' },
          { id: 'cloud-security-kb', name: '云安全产品知识库' },
          { id: 'ddos-overview', name: 'DDoS云高防销售概述' },
          { id: 'ddos-insurance', name: '云高防保险高防包及弹性防护包运营方案' },
          { id: 'security-assistant', name: '云安全小助手' },
          { id: 'security-license', name: '安全产品销售许可证认证资质' },
        ],
      },
      {
        id: 'eo',
        name: 'EO',
        products: [
          { id: 'eo-edge', name: '渠电版-EO(边缘安全加速平台)' },
          { id: 'geo-quote', name: 'GEO报价' },
        ],
      },
      {
        id: 'arm-cloud',
        name: 'arm云',
        products: [
          { id: 'arm-presales', name: 'ARM云-售前支持&招投标材料' },
          { id: 'arm-industry-solution', name: '分行业/场景解决方案' },
          { id: 'cloud-phone-list', name: '智能云官网云手机商品清单、查询及购买路径' },
          { id: 'cloud-phone-faq', name: '云手机常见问题回复' },
          { id: 'arm-marketing-kit', name: 'ARM云市场营销工具包' },
          { id: 'cloud-desktop-tool', name: '云桌面销售工具' },
        ],
      },
      {
        id: 'enterprise-service',
        name: '企服',
        products: [
          { id: 'sms-sales', name: 'SMS产品销售材料' },
          { id: 'baidu-sms', name: '百度智能云短信sms' },
          { id: 'sms-access', name: '短信业务接入流程' },
          { id: 'cloud-communication', name: '云通信' },
        ],
      },
      {
        id: 'video-cloud',
        name: '视频云平台',
        products: [
          { id: 'video-sales-guide', name: '视频云产品销售指南' },
          { id: 'mcp-vod-kit', name: 'MCP&VOD基础产品销售工具包' },
          { id: 'mcp-quality', name: 'MCP视频质检功能说明' },
          { id: 'rtc-kit', name: 'RTC多模态实时互动产品销售工具包' },
          { id: 'live-event-kit', name: '赛事直播销售工具包' },
        ],
      },
      {
        id: 'map-cloud',
        name: '图云产品',
        products: [
          { id: 'tele-sales-hot', name: '电销渠道爆品' },
          { id: 'map-license', name: '地图商用授权一页纸' },
          { id: 'culture-map', name: '生态专项区县&文旅一张图' },
          { id: 'dmi', name: '慧眼大数据DMI' },
          { id: 'map-standard-list', name: '图云标品一览' },
          { id: 'white-list-240315', name: '电销白名单240315' },
          { id: 'white-list', name: '电销白名单' },
          { id: 'charging-map-solution', name: '充电桩上图售前方案' },
          { id: 'map-channel-policy', name: '图云生态/渠道政策' },
          { id: 'map-dmi-c', name: '地图慧眼C端产品说明' },
          { id: 'map-channel-direction', name: '图云生态渠道方向' },
        ],
      },
    ],
  },
  {
    id: 'ai-engine',
    name: 'AI引擎-大模型',
    children: [
      {
        id: 'ai-engine-core',
        name: 'AI引擎',
        products: [
          { id: 'ai-capability-kb', name: 'AI能力引擎知识库' },
          { id: 'textmind', name: 'textmind' },
          { id: 'textmind-test-guide', name: 'textmind测试操作指导（手册与视频）' },
          { id: 'speech-product-nav', name: '语音产品信息对接导航（单独）' },
          { id: 'machine-translation-private', name: '智能翻译平台（机器翻译_私有化）' },
          { id: 'baidu-translate-enterprise', name: '百度翻译企业版' },
          { id: 'speech-translation-sdk-doc', name: '语音翻译SDK-服务说明及接入文档更新' },
          { id: 'translate-faq-external', name: '百度翻译企业版、AI+人工翻译常见问答-对外' },
        ],
      },
      {
        id: 'large-model',
        name: '大模型',
        products: [
          { id: 'new-model-training', name: '新模型（4.5T＆X1T）专项培训' },
          { id: 'qianfan-gtm-secret', name: '千帆融合🔥GTM成交秘籍[陆续补充中]' },
          { id: 'ai-search-case-study', name: 'AI搜索知识点&案例拆解' },
          { id: 'steam-model-sales-book', name: '【持续刷新】蒸汽机模型销售红宝书' },
          { id: 'qianfan-video-doc', name: 'Qianfan-Video说明文档（可灵、vidu、minimax开白&接口说明文档）' },
          { id: 'qianfan-platform-guide', name: '百度智能云千帆大模型平台导览' },
          { id: 'qianfan-platform-fusion', name: '🔍千帆平台【融合版】' },
          { id: 'qianfan-public-kb', name: '千帆平台部公开知识库' },
          { id: 'qianfan-doc-map', name: '📍千帆平台部文档导航地图' },
          { id: 'qianfan-appbuilder', name: '🔥千帆AppBuilder' },
          { id: 'appbuilder-private-public-diff', name: '千帆AppBuilder 私有化与公有云功能差异' },
          { id: 'appbuilder-component-roadmap', name: '千帆AppBuilder组件列表及计划' },
          { id: 'appbuilder-private-quote', name: 'AB私有化报价' },
          { id: 'appbuilder-gtm-deploy-resource', name: '【toGTM】AB平台部署资源' },
          { id: 'databuilder-product-tech', name: 'DataBuilder产品概况与技术（胜算）' },
          { id: 'ai-search-case-study-advanced', name: 'AI搜索知识点&案例拆解' },
          { id: 'large-model-training-course', name: '大模型实战培训课程体系介绍（ACG公开）' },
          { id: 'large-model-value-service-training', name: '大模型增值服务培训（何鑫）' },
          { id: 'qianfan-deepseek-all-in-one', name: '千帆DeepSeek一体机（训推版）销售指导' },
          { id: 'qianfan-all-in-one-sla', name: '千帆一体机标准化交付售后方案（千帆一体机SLA）' },
          { id: 'baige-deepseek-all-in-one', name: '百舸Deepseek一体机' },
          { id: 'yijian-deepseek-all-in-one', name: '一见Deepseek一体机' },
          { id: 'model-selection-guide', name: '如何选择合适模型？（持续更新中）' },
        ],
      },
      {
        id: 'large-model-value-service',
        name: '大模型增值服务',
        products: [
          { id: 'ai-talent-training-sales-kit', name: 'To电销：AI人才培养产品弹药库' },
          { id: 'zhiyi-service-sales-kit', name: '百度智能云知一大模型服务产品弹药库3.0（公开）' },
          { id: 'custom-dev-opportunity-process', name: '【电销】应用定制开发商机反馈流程（CTS增值服务使用手册）' },
          { id: 'value-service-sale-link', name: '大模型增值服务速卖通' },
        ],
      },
      {
        id: 'ai-dev-platform',
        name: 'AI开发平台',
        products: [
          { id: 'easydl', name: 'easydl' },
          { id: 'ai-platform-all-in-one-home', name: 'AI平台 一体机 主页' },
          { id: 'ai-middle-platform-quote', name: '002-AI中台报价参考' },
        ],
      },
      {
        id: 'vision-model-hardware',
        name: '视觉大模型-软硬件产品',
        products: [
          { id: 'yijian-edge-matrix', name: '一见边缘智能产品矩阵' },
          { id: 'yijian-new-hardware-software', name: '一见新软硬一体产品' },
          { id: 'yijian-channel-training', name: '一见产品培训for渠道生态' },
          { id: 'yijian-vision-ai-skill', name: '【销售一指禅】一见·视觉AI技能调用' },
          { id: 'yijian-vision-agent', name: '我是『一见』，视觉智能体平台' },
          { id: 'yijian-deepseek-p800', name: '【销售一指禅】一见·DeepSeek P800一体机' },
          { id: 'yijian-vision-ai-all-in-one', name: '【销售一指禅】一见·视觉AI一体机' },
          { id: 'yijian-public-cloud-buy-guide', name: '一见公有云采购指南' },
          { id: 'honghu-chip', name: '鸿鹄芯片' },
        ],
      },
      {
        id: 'dumate',
        name: 'DuMate',
        products: [
          { id: 'dumate-sales-kit', name: 'DuMate销售弹药库' },
          { id: 'dumate-public-cloud-enterprise-presales', name: 'DuMate公有云企业版售前材料' },
          { id: 'dumate-faq', name: 'DuMate 常见问题解答（FAQ）' },
          { id: 'agent-tool-price-list', name: 'Agent&Tool商品及报价表【To GTM】' },
          { id: 'dumate-personal-channel-price', name: '【个人&渠道版】DuMate商品清单及报价政策' },
        ],
      },
      {
        id: 'big-data',
        name: '大数据',
        products: [
          { id: 'big-data-platform-kb', name: '智能大数据平台知识库' },
          { id: 'acg-big-data-gtm', name: 'ACG大数据平台-GTM材料' },
          { id: 'private-edap', name: '私有化EDAP' },
        ],
      },
    ],
  },
  {
    id: 'smart-app',
    name: '智能应用',
    children: [
      {
        id: 'bi',
        name: 'BI',
        products: [
          { id: 'sugar-bi-knowledge', name: 'Sugar BI GTM专用知识库' },
          { id: 'baidu-gbi-materials-24q4', name: '百度GBI产品资料集（24Q4）' },
          { id: 'gbi-new-price', name: 'GBI新价格版（sugar+GBI）' },
          { id: 'baidu-gbi-intro', name: '百度GBI-产品介绍' },
          { id: 'gbi-presales-faq', name: 'GBI售前FAQ' },
        ],
      },
      {
        id: 'yinian',
        name: '一念',
        products: [
          { id: 'yinian-gtm-materials', name: '【一念】智能内容平台-GTM产品材料' },
          { id: 'icr-content-audit', name: '内容审核平台ICR' },
          { id: 'mca-intelligent-analysis', name: '智能分析MCA' },
          { id: 'recommend-sales-kit', name: '智能推荐销售工具包' },
          { id: 'search-recommend-engine-kit', name: '智能搜推引擎销售工具包（新）' },
          { id: 'ai-painting', name: '02-AI作画' },
          { id: 'icr-teletraining-tools', name: '【ICR - 内容审核】电销培训文档与常用工具' },
        ],
      },
      {
        id: 'xiling',
        name: '曦灵',
        products: [
          { id: 'xiling-digital-human-saas', name: '曦灵数字人SaaS售前资料站' },
          { id: 'digital-employee-presales', name: '数字员工-售前资料站' },
          { id: 'digital-employee-private-quote', name: '数字员工组件私有化平台报价' },
          { id: 'digital-human-all-in-one-yangfan', name: '数字人一体机（杨帆）' },
          { id: 'digital-human-llm-screen', name: '数字人大模型交互屏（一体机）' },
          { id: 'digital-human-live-2d', name: '数字人直播平台2D版' },
          { id: 'digital-human-live-2d-guide', name: '2D数字人直播平台操作文档' },
          { id: 'digital-human-live-2d-shooting', name: '2D数字人直播平台人像拍摄' },
          { id: 'xiling-digital-human-v3-guide', name: '曦灵数字人3.0版本产品操作指南' },
          { id: 'service-digital-human-llm-integration', name: '服务型数字人大模型对接' },
          { id: 'service-digital-human', name: '服务型数字人' },
          { id: 'digital-human-account-apply', name: '流程：数字人公有云&SAAS账号申请' },
          { id: 'keevx-sales-guide', name: 'Keevx销售一指禅' },
          { id: 'keevx-training', name: 'Keevx培训' },
        ],
      },
      {
        id: 'huiboxing',
        name: '慧播星',
        products: [
          { id: 'acg-teletraining', name: 'ACG电销团队培训内容' },
          { id: 'baidu-yijing-price-list', name: '百度一镜（慧播星）产品官方报价单' },
          { id: 'huiboxing-feature-list', name: '产品功能清单' },
          { id: 'external-material-catalog', name: '对外物料目录' },
          { id: 'baidu-yijing-gtm-guide', name: '「百度一镜」慧播星数字人产品介绍及GTM售卖指引' },
          { id: 'acg-huiboxing-channel-material', name: 'ACGx慧播星渠道专项交流材料' },
          { id: 'baidu-yijing-sales-guide', name: '销售一指禅【百度一镜】' },
          { id: 'industry-customer-profile', name: '全场景行业客户画像' },
          { id: 'huiboxing-presales-site', name: '慧播星-售前资料站' },
          { id: 'huiboxing-sales-process', name: '慧播星售卖流程（测试-售中-售后）' },
          { id: 'meg-huiboxing-materials', name: 'meg版慧播星对外产品介绍文档、刊例价、折扣政策' },
        ],
      },
      {
        id: 'keyue',
        name: '客悦',
        products: [
          { id: 'marketing-telecom-exchange', name: '智能营销&自营电销交流（11.20）' },
          { id: 'keyue-knowledge-base', name: '客悦全套知识库' },
          { id: 'keyue-customer-service-saas', name: '客悦智能客服专业版（saas)' },
          { id: 'dialogue-insight-package', name: '对话洞察平台资料整合包' },
          { id: 'dialogue-insight-manual-v190', name: '产品手册（v1.9.0）（对话洞察平台）' },
          { id: 'outbound-call-sales-guide', name: '智能外呼公有云-销售宝典' },
          { id: 'outbound-card-device-solution', name: '智能外呼-插卡设备方案' },
          { id: 'callcenter-buffet', name: '智能联络中心(Callcenter)自助餐' },
          { id: 'contact-center-saas-docs', name: '联络中心SaaS产品公开文档' },
        ],
      },
      {
        id: 'office',
        name: '办公',
        products: [
          { id: 'ruliu-assistant-km-kg', name: '如流&超级助理&知识管理平台&知识图谱' },
          { id: 'zhenzhi-km-platform', name: '甄知-知识管理平台' },
          { id: 'private-enterprise-netdisk', name: '（私有化网盘）企业网盘' },
          { id: 'saas-netdisk', name: '（saas网盘）SaaS网盘' },
        ],
      },
      {
        id: 'dev-efficiency',
        name: '开发提效',
        products: [
          { id: 'miaoda-tele-sop', name: '电销基础SOP（秒哒）' },
          { id: 'miaoda-sales-guide', name: '百度秒哒销售一指禅' },
          { id: 'comate-materials', name: 'Comate产品资料汇总' },
          { id: 'comate-private-price', name: 'Comate报价-刊例（私有化）' },
        ],
      },
      {
        id: 'hogee',
        name: 'Hogee',
        products: [
          { id: 'hogee-short-drama-channel', name: 'Hogee-AI短剧创作工作台for渠道' },
          { id: 'hogee-short-drama-api-price', name: 'Hogee短剧-api报价单' },
          { id: 'hogee-digital-employee-smb', name: 'Hogee数字员工-电渠SMB材料' },
        ],
      },
      {
        id: 'geo',
        name: '生成式引擎优化（GEO）',
        products: [
          { id: 'geo-customer-facing-material', name: '面客材料' },
          { id: 'geo-product-intro', name: '产品介绍' },
          { id: 'geo-core-advantages', name: '我们的GEO核心优势' },
        ],
      },
      {
        id: 'others',
        name: '其他',
        products: [
          { id: 'aisuda-sales-support', name: '爱速搭销售支持材料' },
          { id: 'baidu-public-opinion-intro', name: '百度舆情产品介绍' },
          { id: 'xuperchain-docs', name: '可信跨链 — XuperChain 官方文档' },
          { id: 'digital-twin-map-presales', name: '数字孪生地图售前资料' },
          { id: 'llm-data-labeling-service', name: '大模型数据标注服务' },
          { id: 'famou-public-kb', name: '伐谋公开知识库（伐谋）' },
        ],
      },
    ],
  },
  {
    id: 'industry',
    name: '行业方案',
    children: [
      {
        id: 'financial-industry',
        name: '金融行业',
        products: [
          { id: 'financial-agent-presales', name: '智金·金融智能体 售前产品资料' },
        ],
      },
      {
        id: 'government-industry',
        name: '政务行业',
        products: [
          { id: 'government-doc-center', name: '政务产品文档中心' },
        ],
      },
      {
        id: 'medical-industry',
        name: '医疗行业',
        products: [
          { id: 'lingyi-open-platform-materials', name: '灵医开放平台产品资料清单' },
          { id: 'ai-doctor-assistant-materials', name: 'AI医生助手产品资料清单' },
          { id: 'lingyi-open-platform-intro', name: '【灵医开放平台】通用介绍资料' },
          { id: 'lingyi', name: '灵医' },
          { id: 'lingyi-api-doc-v4', name: '灵医接口文档V4' },
          { id: 'lingyi-chat-bot-doc', name: 'Chat对话接口 - 灵医Bot文档中心' },
          { id: 'cdss-standard-materials', name: '产品资料清单 CDSS标准版' },
          { id: 'cdss-product-intro', name: 'CDSS产品介绍外发' },
          { id: 'lingyi-medical-ai-cases', name: '🔥『灵医』医疗AI大模型 案例集' },
          { id: 'cdss-llm-competitor-analysis', name: 'CDSS大模型版-竞品分析' },
          { id: 'paddle-biomed-ai-solution', name: '【面向销售】螺旋桨-生物医药领域AI解决方案' },
        ],
      },
      {
        id: 'eldercare-health-industry',
        name: '养老/大健康行业',
        products: [
          { id: 'eldercare-agent-materials', name: '居民服务Agent（养老）标准材料汇总' },
          { id: 'eldercare-product-onepager-2025', name: '2025年「养老产品」明白纸' },
          { id: 'resident-service-price-feature-list', name: '居民服务产品「报价&功能」清单' },
          { id: 'xiaodu-smart-home-price-list', name: '居民服务小度智能家居设备报价清单（智慧养老）' },
          { id: 'healthcare-group-list-2025', name: '2025年各地康养集团清单' },
          { id: 'xiaodu-health-screen-materials', name: '小度智能健康屏 共享资料' },
        ],
      },
    ],
  },
  {
    id: 'backup',
    name: '失效/非常用/备份',
    children: [
      {
        id: 'backup-archive',
        name: '失效/非常用/备份',
        products: [
          { id: 'qianfan-pdsa-archive', name: '千帆大模型平台产品方案及报价资料（PDSA知识库）' },
          { id: 'gpu-cloud-server-sales-guide', name: 'GPU云服务器售卖指南' },
          { id: 'rtc-knowledge-base', name: 'RTC知识库' },
          { id: 'keyue-one-trial-process', name: '客悦·ONE试用申请流程' },
          { id: 'aihc-private-archive', name: '【归档】AIHC PRIVATE对外售卖方案(1)' },
          { id: 'meg-huiboxing-api-resale-archive', name: '【已归档】MEG慧播星数字人API在ACG转售合作-20250901' },
        ],
      },
    ],
  },
]
