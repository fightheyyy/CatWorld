/**
 * Cat Matcher — 根据任务需求匹配最合适的在线本地Cat
 *
 * 匹配逻辑：
 *   1. 按 category 从 cat_capabilities 搜索在线本地Cat
 *   2. 按 capability name/description 模糊匹配
 *   3. 按 rating、price、level 综合评分排序
 *   4. 搭档关系加分
 */

const { db, stmts } = require('../models/database');

// 综合评分权重
const WEIGHTS = {
  rating: 0.35,
  level: 0.15,
  price: 0.20,   // 越便宜分越高
  successRate: 0.15,
  relationship: 0.15,
};

/**
 * 搜索匹配的在线本地Cat
 * @param {string} category - 任务类别 (translate/code/draw/data/write/general)
 * @param {object} taskSpec - 任务规格 { title, description, params, estimatedReward }
 * @param {object} opts - 可选参数
 * @param {string} opts.requesterId - 发起者userId，用于查搭档关系
 * @param {number} opts.maxResults - 最多返回几个候选，默认5
 * @returns {Array<{cat, capability, score}>} 按综合评分降序排列
 */
function findMatchingCats(category, taskSpec = {}, opts = {}) {
  const { requesterId, maxResults = 5 } = opts;

  // Step 1: 按 category 搜索在线本地Cat的能力
  let candidates = stmts.getCapabilitiesByCategory.all(category);

  // Step 2: 如果 category 精确匹配不够，用模糊搜索补充
  if (candidates.length < 3 && taskSpec.title) {
    const keyword = `%${taskSpec.title}%`;
    const fuzzy = stmts.searchCapabilities.all(keyword, keyword, keyword);
    // 去重
    const existingIds = new Set(candidates.map(c => c.id));
    for (const f of fuzzy) {
      if (!existingIds.has(f.id)) {
        candidates.push(f);
      }
    }
  }

  // Step 3: 只保留在线的
  candidates = candidates.filter(c => c.online === 1);

  if (candidates.length === 0) return [];

  // Step 4: 计算综合评分
  const maxPrice = Math.max(...candidates.map(c => c.price_per_call || 1), 1);
  const maxLevel = Math.max(...candidates.map(c => c.level || 1), 1);

  const scored = candidates.map(cap => {
    const cat = stmts.getCatById.get(cap.cat_id);
    if (!cat) return null;

    // 各维度归一化到 0-1
    const ratingScore = (cat.rating || 0) / 5.0;
    const levelScore = (cat.level || 1) / maxLevel;
    const priceScore = 1 - ((cap.price_per_call || 0) / maxPrice); // 越便宜越高
    const successScore = (cat.success_rate || 0) / 100;

    // 搭档关系加分
    let relScore = 0;
    if (requesterId) {
      // 查云端Cat的creator是否和这只本地Cat有过协作
      const bond = stmts.getBondLevel.get(cap.cat_id, requesterId);
      if (bond && bond.interaction_count > 0) {
        relScore = Math.min(1, bond.familiarity / 100);
      }
    }

    const totalScore =
      WEIGHTS.rating * ratingScore +
      WEIGHTS.level * levelScore +
      WEIGHTS.price * priceScore +
      WEIGHTS.successRate * successScore +
      WEIGHTS.relationship * relScore;

    return {
      cat,
      capability: cap,
      score: Math.round(totalScore * 100) / 100,
      breakdown: { ratingScore, levelScore, priceScore, successScore, relScore },
    };
  }).filter(Boolean);

  // Step 5: 按评分降序排列
  scored.sort((a, b) => b.score - a.score);

  return scored.slice(0, maxResults);
}

/**
 * 快速检查某个类别是否有在线Cat可用
 */
function hasAvailableCats(category) {
  const caps = stmts.getCapabilitiesByCategory.all(category);
  return caps.some(c => c.online === 1);
}

/**
 * 获取所有在线本地Cat的能力摘要（给意图识别用）
 */
function getAvailableCapabilitySummary() {
  const onlineCats = stmts.listOnlineLocalCats.all();
  if (onlineCats.length === 0) return '当前没有本地Cat在线。';

  const lines = [];
  for (const cat of onlineCats) {
    const caps = stmts.getCatCapabilities.all(cat.id);
    if (caps.length === 0) continue;
    const capNames = caps.map(c => c.name).join('、');
    lines.push(`- ${cat.name} (Lv.${cat.level}): ${capNames}`);
  }

  return lines.length > 0
    ? '当前在线的本地Cat：\n' + lines.join('\n')
    : '当前没有本地Cat在线。';
}

module.exports = { findMatchingCats, hasAvailableCats, getAvailableCapabilitySummary };
