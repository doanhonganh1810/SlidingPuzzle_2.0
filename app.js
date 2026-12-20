(() => {
  'use strict';

  const guidePage = document.querySelector('#guidePage');
  const gamePage = document.querySelector('#gamePage');
  const showGuideButton = document.querySelector('#showGuide');
  const board = document.querySelector('#gameBoard');
  const boardSizeSelect = document.querySelector('#boardSize');
  const numberModeButton = document.querySelector('#numberMode');
  const imageModeButton = document.querySelector('#imageMode');
  const imagePickerRow = document.querySelector('#imagePickerRow');
  const imageInput = document.querySelector('#imageInput');
  const previewCard = document.querySelector('#previewCard');
  const previewImage = document.querySelector('#previewImage');
  const sampleImageButtons = [...document.querySelectorAll('[data-sample-image]')];
  const stepCountLabel = document.querySelector('#stepCount');
  const timeDisplay = document.querySelector('#timeDisplay');
  const hintTitle = document.querySelector('#hintTitle');
  const hintText = document.querySelector('#hintText');
  const hintToggle = document.querySelector('#hintToggle');
  const hintOptions = document.querySelector('#hintOptions');
  const hintAvailability = document.querySelector('#hintAvailability');
  const runHint = document.querySelector('#runHint');
  const statusBox = document.querySelector('#statusBox');
  const statusText = document.querySelector('#statusText');
  const solverButtons = [...document.querySelectorAll('[data-solver]')];
  const recordsDialog = document.querySelector('#recordsDialog');
  const completionDialog = document.querySelector('#completionDialog');
  const recordList = document.querySelector('#recordList');
  const bestScoreLabel = document.querySelector('#bestScore');
  const dialogBest = document.querySelector('#dialogBest');

  const RECORDS_KEY = 'sliding-puzzle-records-v1';
  const SIZE_MIN = 3;
  const SIZE_MAX = 9;

  let size = 3;
  let state = [];
  let mode = 'numbers';
  let imageUrl = '';
  let objectUrl = '';
  let steps = 0;
  let elapsedSeconds = 0;
  let timerId = null;
  let hasStarted = false;
  let isFinished = false;
  let isBusy = false;
  let solutionPath = null;
  let solutionMethod = null;

  // Xáo bàn theo quy tắc chẵn lẻ của mục tiêu chuẩn: số tăng dần, ô trống ở cuối.
  function createSolvableBoard(boardSize) {
    const tiles = Array.from({ length: boardSize * boardSize }, (_, index) => index);
    let shuffled;
    do {
      shuffled = tiles.slice();
      for (let i = shuffled.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
    } while (!isSolvable(shuffled, boardSize));

    // Tránh tạo một ván đã hoàn thành ngay từ lúc bắt đầu.
    if (isWinningState(shuffled)) {
      const blank = shuffled.indexOf(0);
      const neighbor = blank === 0 ? blank + 1 : blank - 1;
      [shuffled[blank], shuffled[neighbor]] = [shuffled[neighbor], shuffled[blank]];
    }
    return shuffled;
  }

  // Đếm nghịch thế; với bàn chẵn, xét thêm hàng của ô trống tính từ dưới lên.
  function isSolvable(tiles, boardSize) {
    const numberedTiles = tiles.filter((value) => value !== 0);
    let inversions = 0;
    for (let i = 0; i < numberedTiles.length; i++) {
      for (let j = i + 1; j < numberedTiles.length; j++) {
        if (numberedTiles[i] > numberedTiles[j]) inversions++;
      }
    }
    if (boardSize % 2 === 1) return inversions % 2 === 0;
    const rowFromBottom = boardSize - Math.floor(tiles.indexOf(0) / boardSize);
    // Với đích chuẩn ô trống ở góc dưới phải, tổng này phải là số lẻ.
    return (inversions + rowFromBottom) % 2 === 1;
  }

  function formatTime(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const seconds = (totalSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }

  function setStatus(message, type = '') {
    statusText.textContent = message;
    statusBox.classList.toggle('is-success', type === 'success');
    statusBox.classList.toggle('is-warning', type === 'warning');
  }

  function setHint(message) {
    hintText.textContent = message;
  }

  function setHintMenuOpen(open) {
    hintOptions.hidden = !open;
    hintToggle.setAttribute('aria-expanded', String(open));
  }

  function updateHintActions() {
    hintToggle.disabled = isBusy || isFinished;
    hintAvailability.hidden = size === 3;
    if (isBusy || isFinished) setHintMenuOpen(false);
    const hasSolution = Boolean(solutionPath && solutionPath.length > 1 && solutionMethod);
    runHint.hidden = !hasSolution || isBusy || isFinished;
    const name = solutionMethod === 'ASTAR' ? 'A*' : solutionMethod;
    runHint.textContent = name ? `Cho máy chạy ${name}` : 'Cho máy tự giải';
    solverButtons.forEach((button) => {
      button.setAttribute('aria-pressed', String(button.dataset.solver === solutionMethod));
    });
  }

  function updateStats() {
    stepCountLabel.textContent = String(steps);
    timeDisplay.textContent = formatTime(elapsedSeconds);
  }

  function updateControls() {
    const imageMode = mode === 'image';
    numberModeButton.classList.toggle('is-active', !imageMode);
    imageModeButton.classList.toggle('is-active', imageMode);
    numberModeButton.setAttribute('aria-selected', String(!imageMode));
    imageModeButton.setAttribute('aria-selected', String(imageMode));
    imagePickerRow.hidden = !imageMode;
    previewCard.hidden = !imageMode || !imageUrl;
    sampleImageButtons.forEach((button) => {
      const selected = imageMode && imageUrl === button.dataset.sampleImage;
      button.classList.toggle('is-selected', selected);
      button.setAttribute('aria-pressed', String(selected));
    });
    document.querySelector('#boardTitle').textContent = imageMode ? 'Xếp lại bức ảnh' : 'Sắp xếp các con số';
    document.querySelector('#modeBadge').textContent = imageMode ? 'CHẾ ĐỘ ẢNH' : 'CHẾ ĐỘ SỐ';
    const canUseSolvers = size === 3 && !isBusy && !isFinished;
    solverButtons.forEach((button) => {
      button.disabled = !canUseSolvers;
      button.title = size === 3 ? '' : 'BFS, DFS và A* hiện chỉ hỗ trợ bàn cờ 3 × 3.';
    });
    boardSizeSelect.disabled = isBusy;
    document.querySelector('#newGame').disabled = isBusy;
    document.querySelector('#abandonGame').disabled = isBusy || isFinished;
    numberModeButton.disabled = isBusy;
    imageModeButton.disabled = isBusy;
    document.querySelector('#chooseImage').disabled = isBusy;
    board.setAttribute('aria-label', `Bàn cờ xếp ô ${size} nhân ${size}`);
    updateHintActions();
  }

  function renderBoard() {
    board.innerHTML = '';
    board.style.gridTemplateColumns = `repeat(${size}, minmax(0, 1fr))`;
    board.style.setProperty('--size', size);
    board.dataset.size = size;
    const gap = Number.parseFloat(window.getComputedStyle(board).columnGap) || 0;
    const tileWidth = (board.clientWidth - Math.max(0, size - 1) * gap) / size;
    board.style.setProperty('--tile-font-size', `${Math.max(10, Math.min(38, tileWidth * 0.32))}px`);
    board.classList.toggle('image-mode', mode === 'image' && Boolean(imageUrl));
    const suggestedTile = solutionPath && solutionPath.length > 1
      ? solutionPath[0][solutionPath[1].indexOf(0)]
      : null;
    const blankIndex = state.indexOf(0);

    state.forEach((value, index) => {
      const tile = document.createElement('button');
      const row = Math.floor(index / size);
      const col = index % size;
      tile.type = 'button';
      tile.className = value === 0 ? 'tile is-empty' : 'tile';
      const isSuggested = value !== 0 && value === suggestedTile;
      if (isSuggested) tile.classList.add('is-hint-target');
      tile.setAttribute('aria-label', value === 0
        ? 'Ô trống'
        : isSuggested ? `Ô số ${value}, ô gợi ý cần bấm` : `Ô số ${value}`);
      if (isSuggested) tile.title = 'Ô đang phát sáng là ô cần bấm tiếp theo.';
      tile.disabled = isFinished || isBusy || value === 0;
      tile.dataset.index = index;

      if (value !== 0) {
        if (mode === 'image' && imageUrl) {
          // Ô số 1 nhận mảnh ảnh đầu tiên; ô trống ở cuối nên mảnh cuối không được hiển thị.
          const imageRow = Math.floor((value - 1) / size);
          const imageCol = (value - 1) % size;
          // Mỗi mảnh dùng lại ảnh gốc, căn nền theo hàng và cột để hiện đúng vùng ảnh.
          tile.style.backgroundImage = `url("${imageUrl}")`;
          tile.style.setProperty('--image-size', `${size * 100}% ${size * 100}%`);
          const x = size === 1 ? 0 : (imageCol / (size - 1)) * 100;
          const y = size === 1 ? 0 : (imageRow / (size - 1)) * 100;
          tile.style.setProperty('--image-position', `${x}% ${y}%`);
        } else {
          const number = document.createElement('span');
          number.className = 'tile-number';
          number.textContent = value;
          tile.append(number);
        }
        if (isSuggested) {
          const marker = document.createElement('span');
          marker.className = 'tile-hint';
          marker.setAttribute('aria-hidden', 'true');
          // Mũi tên hướng từ ô được gợi ý về ô trống.
          const offset = blankIndex - index;
          const direction = offset === -size ? ['up', '↑'] : offset === size ? ['down', '↓']
            : offset === -1 ? ['left', '←'] : ['right', '→'];
          marker.classList.add(`hint-${direction[0]}`);
          marker.textContent = direction[1];
          tile.append(marker);
        }
         tile.addEventListener('click', () => {
          if (!moveTile(index)) window.PuzzleAudio?.play('tap');
        });
      } else {
        tile.setAttribute('aria-label', 'Ô trống');
      }
      board.append(tile);
    });
  }

  function stopTimer() {
    if (timerId !== null) window.clearInterval(timerId);
    timerId = null;
  }

  function startTimer() {
    if (timerId !== null || isFinished) return;
    timerId = window.setInterval(() => {
      elapsedSeconds++;
      updateStats();
    }, 1000);
  }

  function newGame() {
    stopTimer();
    state = createSolvableBoard(size);
    steps = 0;
    elapsedSeconds = 0;
    hasStarted = false;
    isFinished = false;
    isBusy = false;
    solutionPath = null;
    solutionMethod = null;
    setHintMenuOpen(false);
    updateStats();
    hintTitle.textContent = 'Đường gợi ý';
    setHint(size === 3 ? 'Nhấn Gợi ý để chọn BFS, DFS hoặc A*.' : 'Gợi ý giải thuật hiện chỉ hỗ trợ bàn cờ 3 × 3.');
    setStatus(mode === 'image' && !imageUrl
      ? 'Chọn ảnh từ thiết bị để bắt đầu chơi với ảnh.'
      : 'Chọn một ô nằm cạnh khoảng trống để bắt đầu.');
    updateControls();
    renderBoard();
  }

  function updateHintAfterMove(movedTile) {
    if (!solutionPath || solutionPath.length < 2) return;
    const nextState = solutionPath[1];
    const nextBlank = nextState.indexOf(0);
    const expectedTile = solutionPath[0][nextBlank];
    if (movedTile === expectedTile) {
      solutionPath.shift();
      if (solutionPath.length < 2) {
        setHint('Bạn đã đi hết các bước trong gợi ý.');
        setStatus('Đúng rồi! Bạn đã đi hết các bước trong gợi ý.');
      } else {
        setHint(`Còn ${solutionPath.length - 1} bước: ${getSuggestedTiles(solutionPath).join(' → ')}`);
        setStatus('Đúng rồi! Ô đang phát sáng là bước tiếp theo.');
      }
    } else {
      solutionPath = null;
      solutionMethod = null;
      hintTitle.textContent = 'Đường gợi ý';
      setHint('Nước đi vừa rồi lệch khỏi gợi ý. Hãy yêu cầu một lời giải mới.');
      setStatus('Bạn đã đi lệch khỏi gợi ý. Hãy yêu cầu một lời giải mới.', 'warning');
    }
  }

  // Lấy số hiệu của ô cần bấm ở mỗi cặp trạng thái liên tiếp trong lời giải.
  function getSuggestedTiles(path) {
    const sequence = [];
    for (let i = 0; i < path.length - 1; i++) {
      const blankInNext = path[i + 1].indexOf(0);
      sequence.push(path[i][blankInNext]);
    }
    return sequence;
  }

  function moveTile(index) {
    if (isBusy || isFinished || state[index] === 0) return;
    const blank = state.indexOf(0);
    const row = Math.floor(index / size);
    const col = index % size;
    const blankRow = Math.floor(blank / size);
    const blankCol = blank % size;
    if (Math.abs(row - blankRow) + Math.abs(col - blankCol) !== 1) return;

    const movedTile = state[index];
    [state[index], state[blank]] = [state[blank], state[index]];
      window.PuzzleAudio?.play('slide');
    steps++;
    if (!hasStarted) {
      hasStarted = true;
      startTimer();
    }
    updateHintAfterMove(movedTile);
    updateHintActions();
    updateStats();
    renderBoard();
    checkForWin(false);
    return true;
  }

  function isWinningState(current) {
    const blankFirst = current.every((value, index) => value === index);
    const blankLast = current.every((value, index) => value === (index === current.length - 1 ? 0 : index + 1));
    return blankFirst || blankLast;
  }

  function checkForWin(solvedByComputer) {
    if (!isWinningState(state)) return false;
    window.PuzzleAudio?.play('win');
    isFinished = true;
    stopTimer();
    renderBoard();
    updateControls();
    if (solvedByComputer) {
      setStatus('Máy đã giải xong bàn cờ. Thành tích của ván này không được tính.', 'success');
      showCompletionDialog(true, { saved: false, isNewRecord: false }, steps);
    } else {
      const recordResult = saveRecord();
      renderRecordSummary();
      setStatus(recordResult.saved
        ? 'Chúc mừng! Bạn đã hoàn thành và kỷ lục đã được lưu.'
        : 'Bạn đã hoàn thành, nhưng trình duyệt không cho phép lưu kỷ lục.', recordResult.saved ? 'success' : 'warning');
      showCompletionDialog(false, recordResult, steps);
    }
    setHint('HOÀN THÀNH!');
    hintTitle.textContent = 'Hoàn thành';
    return true;
  }

  function readRecords() {
    try {
      const stored = JSON.parse(localStorage.getItem(RECORDS_KEY) || '[]');
      return Array.isArray(stored) ? stored.filter((entry) => entry && Number.isFinite(entry.steps)) : [];
    } catch {
      return [];
    }
  }

  function saveRecord() {
    const records = readRecords();
    const previousBest = getBestRecord(records);
    const currentRecord = {
      date: new Date().toISOString(),
      mode: mode === 'image' ? 'Ảnh' : 'Số',
      size,
      steps,
      seconds: elapsedSeconds,
    };
    records.push(currentRecord);
    try {
      localStorage.setItem(RECORDS_KEY, JSON.stringify(records.slice(-100)));
      const isNewRecord = !previousBest
        || steps < previousBest.steps
        || (steps === previousBest.steps && elapsedSeconds < (previousBest.seconds ?? Number.MAX_SAFE_INTEGER));
      return { saved: true, isNewRecord };
    } catch {
      return { saved: false, isNewRecord: false };
    }
  }

  function recordLabel(record) {
    return `${record.mode} ${record.size}×${record.size} · ${record.steps} bước · ${formatTime(record.seconds || 0)}`;
  }

  function getBestRecord(records) {
    return records.reduce((best, record) => {
      if (!best || record.steps < best.steps) return record;
      if (record.steps === best.steps && (record.seconds || 0) < (best.seconds || 0)) return record;
      return best;
    }, null);
  }

  function getBestTimeRecord(records, recordMode, boardSize) {
    return records
      .filter((record) => record.mode === recordMode && record.size === boardSize)
      .reduce((best, record) => !best || (record.seconds || 0) < (best.seconds || 0) ? record : best, null);
  }

  function showCompletionDialog(solvedByComputer, recordResult, completedStepCount) {
    const records = readRecords();
    const bestSteps = getBestRecord(records);
    const currentMode = mode === 'image' ? 'Ảnh' : 'Số';
    const bestTime = getBestTimeRecord(records, currentMode, size);

    document.querySelector('#completionSteps').textContent = `${completedStepCount} bước`;
    document.querySelector('#completionTime').textContent = formatTime(elapsedSeconds);
    document.querySelector('#completionRecordSteps').textContent = bestSteps ? `${bestSteps.steps} bước` : 'Chưa có';
    document.querySelector('#completionRecordTime').textContent = bestTime ? formatTime(bestTime.seconds || 0) : 'Chưa có';

    const completionMessage = document.querySelector('#completionMessage');
    const completionNote = document.querySelector('#completionNote');
    completionMessage.textContent = solvedByComputer
      ? 'Máy đã sắp xếp xong bàn cờ.'
      : 'Chúc mừng! Bạn đã hoàn thành bàn cờ.';
    completionNote.textContent = solvedByComputer
      ? 'Ván được giải tự động không được thêm vào bảng kỷ lục.'
      : !recordResult.saved
        ? 'Trình duyệt không cho phép lưu kỷ lục của ván này.'
        : recordResult.isNewRecord
          ? 'Kỷ lục mới! Kết quả tốt nhất của bạn đã được cập nhật.'
          : 'Kết quả đã được lưu vào lịch sử chơi.';

    if (typeof completionDialog.showModal === 'function') completionDialog.showModal();
    else completionDialog.setAttribute('open', '');
  }

  function renderRecordSummary() {
    const records = readRecords();
    const best = getBestRecord(records);
    bestScoreLabel.textContent = best ? `${best.steps} bước · ${best.mode} ${best.size}×${best.size}` : 'Chưa có kỷ lục';
    dialogBest.textContent = best ? recordLabel(best) : 'Chưa có kỷ lục';
  }

  function formatDate(dateValue) {
    try {
      return new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(dateValue));
    } catch {
      return 'Ván chơi gần đây';
    }
  }

  function renderRecordsDialog() {
    const records = readRecords();
    renderRecordSummary();
    recordList.innerHTML = '';
    const recent = records.slice(-30).reverse();
    if (recent.length === 0) {
      const empty = document.createElement('li');
      empty.className = 'empty-records';
      empty.textContent = 'Chưa có kỷ lục nào. Hãy hoàn thành một ván để ghi tên lên bảng!';
      recordList.append(empty);
      return;
    }
    recent.forEach((record, index) => {
      const item = document.createElement('li');
      item.className = 'record-row';
      const rank = document.createElement('span');
      rank.className = 'record-rank';
      rank.textContent = String(index + 1).padStart(2, '0');
      const detail = document.createElement('span');
      detail.className = 'record-detail';
      const title = document.createElement('strong');
      title.textContent = `${record.mode} ${record.size}×${record.size} · ${record.steps} bước`;
      const date = document.createElement('small');
      date.textContent = formatDate(record.date);
      detail.append(title, date);
      const time = document.createElement('span');
      time.className = 'record-time';
      time.textContent = formatTime(record.seconds || 0);
      item.append(rank, detail, time);
      recordList.append(item);
    });
  }

  async function handleSolverClick(method) {
    if (isBusy || isFinished) return;
    if (size !== 3) {
      setStatus('BFS, DFS và A* hiện chỉ hỗ trợ bàn cờ 3 × 3.', 'warning');
      return;
    }

    // Chỉ lần bấm thứ hai vào đúng thuật toán mới chạy đường đi; chọn thuật toán khác sẽ tính gợi ý mới.
    if (solutionPath && solutionPath.length > 1 && method === solutionMethod) {
      await animateSolution(solutionPath.map((step) => step.slice()));
      return;
    }

    isBusy = true;
    solutionPath = null;
    solutionMethod = null;
    updateControls();
    renderBoard();
    const solverName = method === 'ASTAR' ? 'A*' : method;
    hintTitle.textContent = `Đường gợi ý: ${solverName}`;
    setHint(`${solverName}: đang tìm lời giải…`);
    setStatus(`${solverName} đang xét các trạng thái bàn cờ…`);

    try {
      // Cho trình duyệt kịp vẽ trạng thái chờ trước khi bắt đầu tìm kiếm.
      await new Promise((resolve) => window.setTimeout(resolve, 20));
      const result = await window.PuzzleSolver.solve({ start: state.slice(), size, method });
      if (result.path && result.path.length > 1) {
        solutionPath = result.path;
        solutionMethod = method;
        const sequence = getSuggestedTiles(solutionPath);
        setHint(`${sequence.length} bước: ${sequence.join(' → ')}`);
        setStatus(`Đã tìm thấy đường đi bằng ${solverName}. Ô phát sáng là ô cần bấm tiếp theo.`);
      } else if (result.path) {
        solutionPath = result.path;
        solutionMethod = method;
        setHint('Bàn cờ đã ở trạng thái đích.');
        setStatus('Bàn cờ đã hoàn thành.');
      } else {
        solutionPath = null;
        solutionMethod = null;
        setHint('Chưa tìm thấy lời giải trong giới hạn tìm kiếm.');
        const limitMessage = result.limitReached
          ? `Đã chạm giới hạn ${result.expanded.toLocaleString('vi-VN')} trạng thái. Hãy xáo lại bàn cờ hoặc thử trạng thái gần đích hơn.`
          : 'Không tìm thấy đường đi đến đích.';
        setStatus(limitMessage, 'warning');
      }
    } catch (error) {
      solutionPath = null;
      solutionMethod = null;
      setHint('Đã xảy ra lỗi khi tìm lời giải.');
      setStatus(`Không thể hoàn tất tìm kiếm: ${error.message || 'lỗi không xác định'}.`, 'warning');
    } finally {
      isBusy = false;
      updateControls();
      renderBoard();
    }
  }

  async function animateSolution(path) {
    if (isBusy || isFinished) return;
    isBusy = true;
    // Xóa dấu sáng của gợi ý thủ công trước khi máy bắt đầu di chuyển các ô.
    solutionPath = null;
    solutionMethod = null;
    stopTimer();
    updateControls();
    renderBoard();
    setHint('Máy đang giải tự động…');
    setStatus('Máy đang lần lượt thực hiện các nước đi…');
    try {
      for (let index = 1; index < path.length; index++) {
        await new Promise((resolve) => window.setTimeout(resolve, 200));
        state = path[index].slice();
        window.PuzzleAudio?.play('slide');
        steps++;
        updateStats();
        renderBoard();
      }
      checkForWin(true);
    } finally {
      isBusy = false;
      updateControls();
      renderBoard();
    }
  }

  function useImageFile(file) {
    if (!file || !file.type.startsWith('image/')) {
      setStatus('Vui lòng chọn một tệp ảnh hợp lệ.', 'warning');
      return;
    }
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    imageUrl = objectUrl;
    previewImage.src = imageUrl;
    previewCard.hidden = false;
    newGame();
    setStatus('Ảnh đã tải lên. Trượt các mảnh để ghép lại hình mẫu.');
  }

  function useSampleImage(source, name) {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = '';
    }
    imageUrl = source;
    mode = 'image';
    previewImage.src = source;
    previewCard.hidden = false;
    newGame();
    setStatus(`${name} đã được chọn. Trượt các mảnh để ghép lại hình mẫu.`);
  }

  function setMode(nextMode) {
    if (isBusy) return;
    mode = nextMode;
    newGame();
    if (mode === 'image' && !imageUrl) {
      setStatus('Chọn ảnh từ thiết bị để bắt đầu chơi với ảnh.');
    }
  }

  function moveBlankWithKeyboard(key) {
    const blank = state.indexOf(0);
    const row = Math.floor(blank / size);
    const col = blank % size;
    let target = -1;
    if (key === 'ArrowUp' && row > 0) target = blank - size;
    if (key === 'ArrowDown' && row < size - 1) target = blank + size;
    if (key === 'ArrowLeft' && col > 0) target = blank - 1;
    if (key === 'ArrowRight' && col < size - 1) target = blank + 1;
    if (target >= 0) moveTile(target);
  }

  function openRecords() {
    renderRecordsDialog();
    if (typeof recordsDialog.showModal === 'function') recordsDialog.showModal();
    else recordsDialog.setAttribute('open', '');
  }

  function closeRecords() {
    if (typeof recordsDialog.close === 'function') recordsDialog.close();
    else recordsDialog.removeAttribute('open');
  }

  function closeCompletion() {
    if (typeof completionDialog.close === 'function') completionDialog.close();
    else completionDialog.removeAttribute('open');
  }

  function enterGame() {
    guidePage.hidden = true;
    gamePage.hidden = false;
    showGuideButton.textContent = 'Hướng dẫn';
    renderBoard();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function returnToGuide() {
    gamePage.hidden = true;
    guidePage.hidden = false;
    showGuideButton.textContent = 'Vào trò chơi';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function initialize() {
    document.querySelector('#startGame').addEventListener('click', enterGame);
    showGuideButton.addEventListener('click', () => {
      if (gamePage.hidden) enterGame();
      else returnToGuide();
    });

    for (let boardSize = SIZE_MIN; boardSize <= SIZE_MAX; boardSize++) {
      const option = document.createElement('option');
      option.value = boardSize;
      option.textContent = `${boardSize} × ${boardSize}`;
      boardSizeSelect.append(option);
    }
    boardSizeSelect.value = '3';

    boardSizeSelect.addEventListener('change', () => {
      size = Number(boardSizeSelect.value);
      newGame();
    });
    document.querySelector('#newGame').addEventListener('click', newGame);
    document.querySelector('#abandonGame').addEventListener('click', () => {
      if (isBusy || isFinished) return;
      isFinished = true;
      solutionPath = null;
      stopTimer();
      updateControls();
      renderBoard();
      setHint('Ván chơi đã dừng.');
      hintTitle.textContent = 'Đường gợi ý';
      setStatus('Bạn đã bỏ cuộc. Xáo lại bàn cờ để chơi tiếp.', 'warning');
    });
    numberModeButton.addEventListener('click', () => setMode('numbers'));
    imageModeButton.addEventListener('click', () => setMode('image'));
    document.querySelector('#chooseImage').addEventListener('click', () => imageInput.click());
    imageInput.addEventListener('change', (event) => {
      useImageFile(event.target.files[0]);
      imageInput.value = '';
    });
    sampleImageButtons.forEach((button) => {
      button.addEventListener('click', () => useSampleImage(button.dataset.sampleImage, button.dataset.sampleName));
    });
    hintToggle.addEventListener('click', () => setHintMenuOpen(hintOptions.hidden));
    solverButtons.forEach((button) => button.addEventListener('click', () => {
      setHintMenuOpen(false);
      handleSolverClick(button.dataset.solver);
    }));
    runHint.addEventListener('click', () => {
      if (solutionMethod) handleSolverClick(solutionMethod);
    });
    document.querySelector('#showRecords').addEventListener('click', openRecords);
    document.querySelector('#closeRecords').addEventListener('click', closeRecords);
    document.querySelector('#doneRecords').addEventListener('click', closeRecords);
    document.querySelector('#closeCompletion').addEventListener('click', closeCompletion);
    document.querySelector('#closeCompletionFooter').addEventListener('click', closeCompletion);
    document.querySelector('#completionNewGame').addEventListener('click', () => {
      closeCompletion();
      newGame();
    });
    document.querySelector('#clearRecords').addEventListener('click', () => {
      if (!readRecords().length) return;
      if (!window.confirm('Xóa toàn bộ lịch sử kỷ lục?')) return;
      try {
        localStorage.removeItem(RECORDS_KEY);
        renderRecordsDialog();
      } catch {
        setStatus('Không thể xóa lịch sử trong trình duyệt này.', 'warning');
      }
    });
    document.addEventListener('keydown', (event) => {
      if (!event.key.startsWith('Arrow')) return;
      if (gamePage.hidden || recordsDialog.open || completionDialog.open) return;
      const target = event.target;
      if (target instanceof HTMLElement && target.closest('input, select, textarea, [contenteditable="true"]')) return;
      event.preventDefault();
      moveBlankWithKeyboard(event.key);
    });
    window.addEventListener('beforeunload', () => {
      stopTimer();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    });
    let resizeTimer = null;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(renderBoard, 80);
    });

    renderRecordSummary();
    newGame();
  }

  initialize();
})();
