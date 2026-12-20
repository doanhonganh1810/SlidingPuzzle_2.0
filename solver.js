/* Bộ giải thuật dùng chung cho bàn cờ trượt 3 × 3. */
(function attachPuzzleSolver(root) {
  'use strict';

  const MAX_EXPANDED = 150000;
  const DFS_DEPTH_LIMIT = 60;

  function stateKey(state) {
    return state.join(',');
  }

  function makeGoal(size) {
    // Mục tiêu chuẩn: các số tăng dần từ 1, ô trống nằm ở góc dưới bên phải.
    const lastIndex = size * size - 1;
    return Array.from({ length: size * size }, (_, index) => index === lastIndex ? 0 : index + 1);
  }

  // Tạo các trạng thái mới bằng cách đổi ô trống với ô ở trên, dưới, trái hoặc phải.
  function getNeighbors(state, size) {
    const blank = state.indexOf(0);
    const row = Math.floor(blank / size);
    const col = blank % size;
    const offsets = [];
    if (row > 0) offsets.push(blank - size);
    if (row < size - 1) offsets.push(blank + size);
    if (col > 0) offsets.push(blank - 1);
    if (col < size - 1) offsets.push(blank + 1);

    return offsets.map((nextIndex) => {
      const next = state.slice();
      next[blank] = next[nextIndex];
      next[nextIndex] = 0;
      return next;
    });
  }

  // Đi ngược bảng trạng thái cha rồi đảo danh sách để lấy đường từ đầu đến đích.
  function reconstructPath(parent, goalKey) {
    const path = [];
    let key = goalKey;
    while (key !== null) {
      path.push(key.split(',').map(Number));
      key = parent.get(key);
    }
    path.reverse();
    return path;
  }

  function yieldToBrowser() {
    return new Promise((resolve) => setTimeout(resolve, 0));
  }

  async function solveBfs(start, size, goal, goalKey) {
    // BFS xét các trạng thái theo từng lớp số bước, nên lời giải tìm thấy đầu tiên là ngắn nhất.
    const startKey = stateKey(start);
    if (startKey === goalKey) return { path: [start], expanded: 0, limitReached: false };

    const queue = [start.slice()];
    let head = 0;
    let expanded = 0;
    const parent = new Map([[startKey, null]]);

    while (head < queue.length && expanded < MAX_EXPANDED) {
      const state = queue[head++];
      const key = stateKey(state);
      expanded++;
      for (const next of getNeighbors(state, size)) {
        const nextKey = stateKey(next);
        if (parent.has(nextKey)) continue;
        parent.set(nextKey, key);
        if (nextKey === goalKey) {
          return { path: reconstructPath(parent, goalKey), expanded, limitReached: false };
        }
        queue.push(next);
      }
      if (expanded % 1200 === 0) await yieldToBrowser();
    }

    return { path: null, expanded, limitReached: head < queue.length };
  }

  async function solveDfs(start, size, goalKey) {
    // DFS đi sâu theo một nhánh trước; giới hạn độ sâu và số trạng thái để tránh tìm quá lâu.
    const startKey = stateKey(start);
    const visited = new Set();
    const path = [];
    let expanded = 0;
    let limitReached = false;

    async function visit(state, depth) {
      const key = stateKey(state);
      if (depth > DFS_DEPTH_LIMIT || visited.has(key)) return false;
      if (expanded >= MAX_EXPANDED) {
        limitReached = true;
        return false;
      }
      path.push(state);
      if (key === goalKey) return true;

      visited.add(key);
      expanded++;
      if (expanded > 0 && expanded % 1200 === 0) await yieldToBrowser();

      for (const next of getNeighbors(state, size)) {
        if (await visit(next, depth + 1)) return true;
        if (limitReached) break;
      }
      path.pop();
      return false;
    }

    if (startKey === goalKey) return { path: [start], expanded: 0, limitReached: false };
    const found = await visit(start.slice(), 0);
    return { path: found ? path.map((state) => state.slice()) : null, expanded, limitReached };
  }

  // Hàng đợi ưu tiên dạng heap để A* luôn lấy trạng thái có điểm f nhỏ nhất.
  class MinHeap {
    constructor(compare) {
      this.items = [];
      this.compare = compare;
    }
    get size() { return this.items.length; }
    push(item) {
      this.items.push(item);
      let index = this.items.length - 1;
      while (index > 0) {
        const parent = Math.floor((index - 1) / 2);
        if (this.compare(this.items[parent], item) <= 0) break;
        this.items[index] = this.items[parent];
        index = parent;
      }
      this.items[index] = item;
    }
    pop() {
      if (this.items.length === 0) return null;
      const first = this.items[0];
      const last = this.items.pop();
      if (this.items.length > 0) {
        let index = 0;
        while (true) {
          const left = index * 2 + 1;
          const right = left + 1;
          if (left >= this.items.length) break;
          let child = left;
          if (right < this.items.length && this.compare(this.items[right], this.items[left]) < 0) child = right;
          if (this.compare(this.items[child], last) >= 0) break;
          this.items[index] = this.items[child];
          index = child;
        }
        this.items[index] = last;
      }
      return first;
    }
  }

  function manhattanDistance(state, size, goalPositions) {
    // Heuristic Manhattan cộng số ô hàng và cột còn cách đích, không tính ô trống.
    let distance = 0;
    for (let index = 0; index < state.length; index++) {
      const value = state[index];
      if (value === 0) continue;
      const target = goalPositions[value];
      distance += Math.abs(Math.floor(index / size) - Math.floor(target / size));
      distance += Math.abs((index % size) - (target % size));
    }
    return distance;
  }

  async function solveAStar(start, size, goal, goalKey) {
    // A* ưu tiên f(n) = g(n) + h(n): chi phí đã đi cộng khoảng cách Manhattan còn lại.
    const startKey = stateKey(start);
    if (startKey === goalKey) return { path: [start], expanded: 0, limitReached: false };

    const goalPositions = new Array(goal.length);
    goal.forEach((value, index) => { goalPositions[value] = index; });
    let order = 0;
    const open = new MinHeap((a, b) => a.f - b.f || a.order - b.order);
    const gScore = new Map([[startKey, 0]]);
    const parent = new Map([[startKey, null]]);
    open.push({ state: start.slice(), key: startKey, g: 0, f: manhattanDistance(start, size, goalPositions), order: order++ });
    let expanded = 0;

    while (open.size > 0 && expanded < MAX_EXPANDED) {
      const current = open.pop();
      if (current.g !== gScore.get(current.key)) continue;
      if (current.key === goalKey) {
        return { path: reconstructPath(parent, goalKey), expanded, limitReached: false };
      }
      expanded++;

      for (const next of getNeighbors(current.state, size)) {
        const nextKey = stateKey(next);
        const tentativeG = current.g + 1;
        if (gScore.has(nextKey) && tentativeG >= gScore.get(nextKey)) continue;
        parent.set(nextKey, current.key);
        gScore.set(nextKey, tentativeG);
        const f = tentativeG + manhattanDistance(next, size, goalPositions);
        open.push({ state: next, key: nextKey, g: tentativeG, f, order: order++ });
      }
      if (expanded % 1200 === 0) await yieldToBrowser();
    }

    return { path: null, expanded, limitReached: open.size > 0 };
  }

  async function solve({ start, size, method }) {
    const goal = makeGoal(size);
    const goalKey = stateKey(goal);
    if (method === 'BFS') return solveBfs(start, size, goal, goalKey);
    if (method === 'DFS') return solveDfs(start, size, goalKey);
    return solveAStar(start, size, goal, goalKey);
  }

  root.PuzzleSolver = { solve };
})(window);
