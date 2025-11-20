// 游戏配置
const CONFIG = {
    ROWS: 4,
    COLS: 8,
    COLORS: ['#00ffff', '#ff00ff', '#00ff00', '#ffff00'], // 赛博霓虹色：青色、品红、绿色、黄色
    MONSTER_ROWS: 6,
    MAX_MONSTERS_PER_WAVE: 6,
    MIN_MONSTERS_PER_WAVE: 2,
    // 属性系统定义
    ELEMENT_TYPES: {
        '#00ffff': {
            name: '冰冻',
            icon: '❄️',
            color: '#00ffff',
            description: 'CRYO - 冰冻能量',
            effectColor: 'rgba(0, 255, 255, 0.8)'
        },
        '#ff00ff': {
            name: '能量',
            icon: '⚡',
            color: '#ff00ff',
            description: 'ENERGY - 纯粹能量',
            effectColor: 'rgba(255, 0, 255, 0.8)'
        },
        '#00ff00': {
            name: '病毒',
            icon: '☣️',
            color: '#00ff00',
            description: 'VIRUS - 数据病毒',
            effectColor: 'rgba(0, 255, 0, 0.8)'
        },
        '#ffff00': {
            name: '雷电',
            icon: '⚡',
            color: '#ffff00',
            description: 'THUNDER - 雷电脉冲',
            effectColor: 'rgba(255, 255, 0, 0.8)'
        }
    }
};

// 游戏状态
const gameState = {
    grid: [],
    monsters: [], // 怪物数组，每个元素是一行，每行是8列的数组
    selectedCells: new Set(),
    coins: 0, // 总金币
    currentGameKills: 0, // 当前游戏击杀数
    currentGameRounds: 0, // 当前游戏回合数
    playerHp: 5,
    maxHp: 5,
    isPaused: false,
    isGameOver: false,
    isGameStarted: false, // 游戏是否已开始
    isRoundLocked: false, // 回合锁定标志，防止连续消除
    totalCoins: parseInt(localStorage.getItem('totalCoins') || '0'), // 累计金币
    upgrades: {
        maxHp: 0, // 生命值升级等级
        skill1: 0, // 技能槽位1 - 量子计算
        skill2: 0, // 技能槽位2 - 数据回收
        skill3: 0, // 技能槽位3 - 数据同步
        skill4: 0, // 技能槽位4
        skill5: 0  // 技能槽位5
    }
};

// DOM 元素
const gridElement = document.getElementById('grid');
const monsterAreaElement = document.getElementById('monsterArea');
const hpElement = document.getElementById('hp');
const endGameBtn = document.getElementById('endGameBtn');
const statsBtn = document.getElementById('statsBtn');
const shopBtn = document.getElementById('shopBtn');
const helpBtn = document.getElementById('helpBtn');

// 创建GM按钮
const gmBtn = document.createElement('button');
gmBtn.id = 'gmBtn';
gmBtn.className = 'btn btn-gm';
gmBtn.textContent = '🔧 GM';
gmBtn.style.cssText = `
    border-color: #9400D3;
    color: #9400D3;
    box-shadow: 0 0 10px rgba(148, 0, 211, 0.5), inset 0 0 10px rgba(148, 0, 211, 0.2);
`;
document.querySelector('.controls').appendChild(gmBtn);

// 生成随机颜色
function getRandomColor() {
    return CONFIG.COLORS[Math.floor(Math.random() * CONFIG.COLORS.length)];
}

// 初始化网格 - 填满整个网格
function initGrid() {
    gameState.grid = [];
    for (let row = 0; row < CONFIG.ROWS; row++) {
        gameState.grid[row] = [];
        for (let col = 0; col < CONFIG.COLS; col++) {
            gameState.grid[row][col] = {
                color: getRandomColor()
            };
        }
    }
    
    // 完全清空怪物区域
    gameState.monsters = [];
    for (let row = 0; row < CONFIG.MONSTER_ROWS; row++) {
        gameState.monsters[row] = [];
        for (let col = 0; col < CONFIG.COLS; col++) {
            gameState.monsters[row][col] = null;
        }
    }
    
    // 清空怪物区域DOM
    monsterAreaElement.innerHTML = '';
    
    // 只在游戏已开始时生成初始怪物
    if (gameState.isGameStarted) {
        spawnMonsters();
    }
    
    renderGrid();
    renderMonsters();
}

// 渲染网格
function renderGrid() {
    gridElement.innerHTML = '';
    for (let row = 0; row < CONFIG.ROWS; row++) {
        for (let col = 0; col < CONFIG.COLS; col++) {
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.dataset.row = row;
            cell.dataset.col = col;
            
            const ball = gameState.grid[row][col];
            if (ball) {
                const ballElement = document.createElement('div');
                ballElement.className = 'ball';
                ballElement.style.backgroundColor = ball.color;
                
                cell.appendChild(ballElement);
                
                // 如果是新生成的球，添加下落动画
                if (ball.isNew) {
                    cell.classList.add('falling');
                    // 动画播放后清除标记
                    setTimeout(() => {
                        ball.isNew = false;
                    }, 600);
                }
            }
            
            cell.addEventListener('click', () => handleCellClick(row, col));
            gridElement.appendChild(cell);
        }
    }
    updateSelectedDisplay();
}

// 处理单元格点击
function handleCellClick(row, col) {
    if (!gameState.isGameStarted || gameState.isGameOver || gameState.isRoundLocked) return;
    
    const ball = gameState.grid[row][col];
    if (!ball) return;
    
    const cellKey = `${row},${col}`;
    
    // 如果点击的是已选中的球，执行消除
    if (gameState.selectedCells.has(cellKey)) {
        removeBalls();
        return;
    }
    
    // 否则，重新选择
    gameState.selectedCells.clear();
    selectConnectedBalls(row, col, ball.color);
    updateSelectedDisplay();
}

// 选择相连的同色球（递归）
function selectConnectedBalls(row, col, color) {
    // 边界检查
    if (row < 0 || row >= CONFIG.ROWS || col < 0 || col >= CONFIG.COLS) {
        return;
    }
    
    const ball = gameState.grid[row][col];
    if (!ball || ball.color !== color) {
        return;
    }
    
    const cellKey = `${row},${col}`;
    if (gameState.selectedCells.has(cellKey)) {
        return;
    }
    
    gameState.selectedCells.add(cellKey);
    
    // 递归检查四个方向
    selectConnectedBalls(row - 1, col, color); // 上
    selectConnectedBalls(row + 1, col, color); // 下
    selectConnectedBalls(row, col - 1, color); // 左
    selectConnectedBalls(row, col + 1, color); // 右
}

// 更新选中状态显示
function updateSelectedDisplay() {
    const cells = gridElement.querySelectorAll('.cell');
    cells.forEach(cell => {
        const row = parseInt(cell.dataset.row);
        const col = parseInt(cell.dataset.col);
        const cellKey = `${row},${col}`;
        
        if (gameState.selectedCells.has(cellKey)) {
            cell.classList.add('selected');
        } else {
            cell.classList.remove('selected');
        }
    });
}

// 消除球
function removeBalls() {
    if (gameState.selectedCells.size === 0) return;
    
    // 锁定回合，防止连续消除
    gameState.isRoundLocked = true;
    
    const cells = gridElement.querySelectorAll('.cell');
    const cellsToRemove = [];
    const attackInfo = []; // 记录每个球的列和颜色
    const affectedCells = new Set(); // 记录所有受技能影响的球
    
    // 添加消除动画
    gameState.selectedCells.forEach(cellKey => {
        const [row, col] = cellKey.split(',').map(Number);
        const cellIndex = row * CONFIG.COLS + col;
        const cell = cells[cellIndex];
        cell.classList.add('removing');
        const ballColor = gameState.grid[row][col].color;
        cellsToRemove.push({ row, col });
        attackInfo.push({ col, color: ballColor, row }); // 添加行信息
        affectedCells.add(cellKey); // 标记为已被影响
    });
    
    // 技能1：量子计算 - 当且仅当消除一个球时，消除四个未被选中的随机球
    if (gameState.upgrades.skill1 > 0 && gameState.selectedCells.size === 1) {
        const unselectedCells = [];
        for (let row = 0; row < CONFIG.ROWS; row++) {
            for (let col = 0; col < CONFIG.COLS; col++) {
                const cellKey = `${row},${col}`;
                if (!affectedCells.has(cellKey) && gameState.grid[row][col]) {
                    unselectedCells.push({ row, col, cellKey });
                }
            }
        }
        
        // 随机选择4个球
        const quantumCount = Math.min(4, unselectedCells.length);
        for (let i = 0; i < quantumCount; i++) {
            const randomIndex = Math.floor(Math.random() * unselectedCells.length);
            const { row, col, cellKey } = unselectedCells.splice(randomIndex, 1)[0];
            const cellIndex = row * CONFIG.COLS + col;
            const cell = cells[cellIndex];
            
            // 添加量子特效
            cell.style.animation = 'quantumEffect 0.4s ease-out';
            cell.classList.add('removing');
            
            const ballColor = gameState.grid[row][col].color;
            cellsToRemove.push({ row, col });
            attackInfo.push({ col, color: ballColor, row }); // 添加行信息
            affectedCells.add(cellKey); // 标记为已被影响
        }
    }
    
    // 技能3：数据同步 - 使面板上三个随机非本次主动消除颜色的球变成消除的球的颜色
    if (gameState.upgrades.skill3 > 0 && attackInfo.length > 0) {
        const selectedColor = attackInfo[0].color;
        const differentColorCells = [];
        
        for (let row = 0; row < CONFIG.ROWS; row++) {
            for (let col = 0; col < CONFIG.COLS; col++) {
                const cellKey = `${row},${col}`;
                if (!affectedCells.has(cellKey) && 
                    gameState.grid[row][col] && 
                    gameState.grid[row][col].color !== selectedColor) {
                    differentColorCells.push({ row, col, cellKey });
                }
            }
        }
        
        // 随机选择3个球进行转换
        const syncCount = Math.min(3, differentColorCells.length);
        for (let i = 0; i < syncCount; i++) {
            const randomIndex = Math.floor(Math.random() * differentColorCells.length);
            const { row, col, cellKey } = differentColorCells.splice(randomIndex, 1)[0];
            const cellIndex = row * CONFIG.COLS + col;
            const cell = cells[cellIndex];
            
            // 添加更明显的同步特效
            cell.style.animation = 'syncEffect 1s ease-in-out';
            cell.style.transform = 'scale(1.5)';
            
            // 延迟改变颜色，让特效先播放
            setTimeout(() => {
                gameState.grid[row][col].color = selectedColor;
                cell.style.transform = '';
                cell.style.animation = '';
                renderGrid();
            }, 500);
            
            affectedCells.add(cellKey); // 标记为已被影响
        }
    }
    
    // 不再因为消除球而得分，得分改为击杀怪物时获得
    updateScore();
    
    // 统一发射所有射弹
    const allBullets = [];
    attackInfo.forEach(({ col, color, row }) => {
        allBullets.push({ col, color, row, type: 'normal' });
    });
    
    // 延迟后移除球并应用重力
    setTimeout(() => {
        cellsToRemove.forEach(({ row, col }) => {
            gameState.grid[row][col] = null;
        });
        gameState.selectedCells.clear();
        applyGravityAndFill();
        renderGrid();
        
        // 统一发射所有射弹
        const bulletResults = fireAllBullets(allBullets);
        
        // 等待所有射弹和追踪弹完成后再执行回合结算
        bulletResults.promise.then(() => {
            // 回合结算流程
            roundSettlement();
        });
    }, 400);
}

// 回合结算流程
function roundSettlement() {
    // 1. 增加回合数
    gameState.currentGameRounds++;
    
    // 2. 怪物行动（移动）
    moveMonsters();
    
    // 3. 生成新怪物
    spawnMonsters();
    
    // 4. 更新怪物显示
    renderMonsters();
    
    // 5. 检查游戏结束（怪物攻击判定）
    // checkGameOver会处理攻击动画和回合解锁
    checkGameOver();
}

// 应用重力并填充新球
function applyGravityAndFill() {
    for (let col = 0; col < CONFIG.COLS; col++) {
        // 收集该列所有非空球
        const balls = [];
        for (let row = 0; row < CONFIG.ROWS; row++) {
            if (gameState.grid[row][col]) {
                balls.push(gameState.grid[row][col]);
            }
        }
        
        // 计算需要生成的新球数量
        const emptyCount = CONFIG.ROWS - balls.length;
        
        // 在顶部生成新球，并标记为新生成的球
        for (let i = 0; i < emptyCount; i++) {
            balls.unshift({
                color: getRandomColor(),
                isNew: true // 标记为新生成的球
            });
        }
        
        // 重新填充该列
        for (let row = 0; row < CONFIG.ROWS; row++) {
            gameState.grid[row][col] = balls[row];
        }
    }
}

// 更新显示
function updateScore() {
    // 只更新生命值显示，金币只在商店显示
    hpElement.textContent = `${gameState.playerHp}/${gameState.maxHp}`;
}

// 重置游戏
function resetGame() {
    gameState.coins = 0;
    gameState.currentGameKills = 0;
    gameState.currentGameRounds = 0;
    gameState.playerHp = 5 + gameState.upgrades.maxHp;
    gameState.maxHp = 5 + gameState.upgrades.maxHp;
    gameState.selectedCells.clear();
    gameState.isGameOver = false;
    gameState.isGameStarted = false; // 重置为未开始状态
    gameState.isRoundLocked = false; // 重置回合锁定
    
    // 移除游戏结束界面
    const gameOverOverlay = document.querySelector('.game-over-overlay');
    if (gameOverOverlay) {
        gameOverOverlay.remove();
    }
    
    // 完全重置游戏界面
    initGrid();
    updateScore();
    
    // 显示商店按钮（游戏开始前可见）
    shopBtn.style.display = 'block';
    
    // 更新按钮状态
    updateEndGameButton();
}

// 立刻结束游戏或开始新游戏
function endGameNow() {
    if (gameState.isGameOver) {
        // 如果游戏已结束，则开始新游戏
        resetGame();
    } else if (!gameState.isGameStarted) {
        // 如果游戏未开始，则开始游戏
        startGame();
    } else {
        // 如果游戏进行中，则结束游戏
        gameState.playerHp = 0;
        updateScore();
        gameOver();
    }
}

// 开始游戏
function startGame() {
    gameState.isGameStarted = true;
    gameState.isGameOver = false;
    
    // 隐藏商店按钮
    shopBtn.style.display = 'none';
    
    // 生成初始怪物
    spawnMonsters();
    renderMonsters();
    
    // 更新按钮状态
    updateEndGameButton();
}

// 更新结束游戏按钮的显示
function updateEndGameButton() {
    if (gameState.isGameOver || !gameState.isGameStarted) {
        endGameBtn.textContent = '🚀 START';
        endGameBtn.classList.remove('btn-danger');
        endGameBtn.classList.add('btn-primary');
    } else {
        endGameBtn.textContent = '⚠️ TERMINATE';
        endGameBtn.classList.remove('btn-primary');
        endGameBtn.classList.add('btn-danger');
    }
}

// 显示数据面板
function showStats() {
    const overlay = document.createElement('div');
    overlay.className = 'game-over-overlay';
    
    const panel = document.createElement('div');
    panel.className = 'game-over-panel';
    panel.style.maxWidth = '500px';
    
    const title = document.createElement('h2');
    title.textContent = '📊 SYSTEM STATUS';
    
    const statsContainer = document.createElement('div');
    statsContainer.style.cssText = `
        margin-top: 20px;
        text-align: left;
        color: white;
    `;
    
    // 技能描述
    const skillDescriptions = {
        skill1: gameState.upgrades.skill1 > 0 ? '⚡ 量子计算：消除单个球时额外消除4个随机球' : '🔒 MODULE 1：LOCKED',
        skill2: gameState.upgrades.skill2 > 0 ? '🔷 数据回收：射弹未命中时对随机敌人造成伤害' : '🔒 MODULE 2：LOCKED',
        skill3: gameState.upgrades.skill3 > 0 ? '🔶 数据同步：消除时随机转换3个球的颜色' : '🔒 MODULE 3：LOCKED',
        skill4: '🔒 MODULE 4：LOCKED',
        skill5: '🔒 MODULE 5：LOCKED'
    };
    
    statsContainer.innerHTML = `
        <div style="background: rgba(0, 255, 255, 0.1); border: 2px solid rgba(0, 255, 255, 0.3); padding: 15px; margin: 10px 0; border-radius: 5px;">
            <h3 style="margin-bottom: 10px; color: #00ffff; text-shadow: 0 0 10px #00ffff;">⚔️ CURRENT SESSION</h3>
            <p style="margin: 5px 0;">❤️ HP：${gameState.playerHp}/${gameState.maxHp}</p>
            <p style="margin: 5px 0;">💀 KILLS：${gameState.currentGameKills}</p>
            <p style="margin: 5px 0;">🔄 ROUNDS：${gameState.currentGameRounds}</p>
            <p style="margin: 5px 0;">💎 CREDITS：${gameState.coins}</p>
        </div>
        
        <div style="background: rgba(0, 255, 255, 0.1); border: 2px solid rgba(0, 255, 255, 0.3); padding: 15px; margin: 10px 0; border-radius: 5px;">
            <h3 style="margin-bottom: 10px; color: #00ffff; text-shadow: 0 0 10px #00ffff;">💎 PERMANENT UPGRADES</h3>
            <p style="margin: 5px 0;">❤️ HP CORE：Lv.${gameState.upgrades.maxHp}</p>
        </div>
        
        <div style="background: rgba(0, 255, 255, 0.1); border: 2px solid rgba(0, 255, 255, 0.3); padding: 15px; margin: 10px 0; border-radius: 5px;">
            <h3 style="margin-bottom: 10px; color: #00ffff; text-shadow: 0 0 10px #00ffff;">⚡ SKILL MODULES</h3>
            <p style="margin: 5px 0; ${gameState.upgrades.skill1 > 0 ? '' : 'opacity: 0.6;'}">${skillDescriptions.skill1}</p>
            <p style="margin: 5px 0; ${gameState.upgrades.skill2 > 0 ? '' : 'opacity: 0.6;'}">${skillDescriptions.skill2}</p>
            <p style="margin: 5px 0; ${gameState.upgrades.skill3 > 0 ? '' : 'opacity: 0.6;'}">${skillDescriptions.skill3}</p>
            <p style="margin: 5px 0; opacity: 0.6;">${skillDescriptions.skill4}</p>
            <p style="margin: 5px 0; opacity: 0.6;">${skillDescriptions.skill5}</p>
        </div>
        
        <div style="background: rgba(0, 255, 255, 0.1); border: 2px solid rgba(0, 255, 255, 0.3); padding: 15px; margin: 10px 0; border-radius: 5px;">
            <h3 style="margin-bottom: 10px; color: #00ffff; text-shadow: 0 0 10px #00ffff;">💎 CREDIT BALANCE</h3>
            <p style="margin: 5px 0; font-size: 1.3rem; color: #FFD700; text-shadow: 0 0 10px #FFD700;">TOTAL：${gameState.totalCoins}</p>
        </div>
    `;
    
    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'EXIT';
    closeBtn.style.cssText = `
        margin-top: 20px;
        padding: 12px 30px;
        background: rgba(255, 0, 128, 0.1);
        color: #ff0080;
        border: 2px solid #ff0080;
        border-radius: 5px;
        cursor: pointer;
        font-weight: bold;
        font-size: 1rem;
        box-shadow: 0 0 10px rgba(255, 0, 128, 0.5);
        transition: all 0.3s ease;
    `;
    closeBtn.addEventListener('click', () => {
        overlay.remove();
    });
    
    panel.appendChild(title);
    panel.appendChild(statsContainer);
    panel.appendChild(closeBtn);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
}

// 显示帮助说明
function showHelp() {
    const overlay = document.createElement('div');
    overlay.className = 'help-overlay';
    
    const panel = document.createElement('div');
    panel.className = 'help-panel';
    
    const title = document.createElement('h3');
    title.textContent = '⚡ SYSTEM INFO ⚡';
    
    const instructions = document.createElement('ul');
    instructions.innerHTML = `
        <li>点击能量球，选中相连的同色能量单元</li>
        <li>再次点击发射能量脉冲，消灭入侵单元</li>
        <li>每个能量球发射一枚脉冲弹，对目标造成1点属性伤害</li>
        <li>❄️ 冰冻（青色）、⚡ 能量（品红）、☣️ 病毒（绿色）、⚡ 雷电（黄色）</li>
        <li>消灭入侵者获得信用点！每回合敌人下移并生成新单元</li>
        <li>入侵者到达底部会发起攻击，造成其剩余HP的伤害</li>
        <li>你有5点生命值，HP归零系统崩溃！</li>
        <li>系统崩溃后根据击杀数和存活回合数获得信用点奖励</li>
        <li>在商店使用信用点购买永久升级，强化你的系统！</li>
    `;
    
    panel.appendChild(title);
    panel.appendChild(instructions);
    overlay.appendChild(panel);
    
    // 点击遮罩层关闭
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.remove();
        }
    });
    
    document.body.appendChild(overlay);
}

// 事件监听
endGameBtn.addEventListener('click', endGameNow);
statsBtn.addEventListener('click', showStats);
shopBtn.addEventListener('click', showShop);
helpBtn.addEventListener('click', showHelp);
gmBtn.addEventListener('click', showGMPanel);

// 生成怪物
function spawnMonsters() {
    // 在最上行随机生成2-6个怪物
    const monsterCount = Math.floor(Math.random() * (CONFIG.MAX_MONSTERS_PER_WAVE - CONFIG.MIN_MONSTERS_PER_WAVE + 1)) + CONFIG.MIN_MONSTERS_PER_WAVE;
    const availableColumns = Array.from({ length: CONFIG.COLS }, (_, i) => i);
    
    // 随机选择列
    for (let i = 0; i < monsterCount; i++) {
        const randomIndex = Math.floor(Math.random() * availableColumns.length);
        const col = availableColumns.splice(randomIndex, 1)[0];
        
        // 随机1-2点血量
        const hp = Math.floor(Math.random() * 2) + 1;
        gameState.monsters[0][col] = { hp };
    }
}

// 怪物下移
function moveMonsters() {
    const bottomRow = CONFIG.MONSTER_ROWS - 1;
    
    // 先处理最底行的怪物 - 如果已经准备攻击，则不移动
    const bottomRowMonsters = [];
    for (let col = 0; col < CONFIG.COLS; col++) {
        if (gameState.monsters[bottomRow][col] && gameState.monsters[bottomRow][col].readyToAttack) {
            bottomRowMonsters.push({ col, monster: gameState.monsters[bottomRow][col] });
        }
    }
    
    // 从下往上移动（不包括已经准备攻击的怪物）
    for (let row = CONFIG.MONSTER_ROWS - 1; row > 0; row--) {
        for (let col = 0; col < CONFIG.COLS; col++) {
            // 如果这个位置有准备攻击的怪物，跳过
            const hasReadyMonster = bottomRowMonsters.some(m => m.col === col && row === bottomRow);
            if (!hasReadyMonster) {
                gameState.monsters[row][col] = gameState.monsters[row - 1][col];
            }
        }
    }
    
    // 清空第一行
    for (let col = 0; col < CONFIG.COLS; col++) {
        gameState.monsters[0][col] = null;
    }
}

// 渲染怪物
function renderMonsters() {
    // 保存所有现有的射弹元素
    const existingBullets = Array.from(monsterAreaElement.querySelectorAll('.bullet'));
    
    monsterAreaElement.innerHTML = '';
    
    const bottomRow = CONFIG.MONSTER_ROWS - 1;
    
    for (let row = 0; row < CONFIG.MONSTER_ROWS; row++) {
        for (let col = 0; col < CONFIG.COLS; col++) {
            const cell = document.createElement('div');
            cell.className = 'monster-cell';
            cell.dataset.row = row;
            cell.dataset.col = col;
            
            const monster = gameState.monsters[row][col];
            if (monster) {
                const monsterElement = document.createElement('div');
                monsterElement.className = 'monster';
                
                // 如果怪物在最底行，添加警告样式
                if (row === bottomRow) {
                    monsterElement.classList.add('warning');
                }
                
                const hpElement = document.createElement('div');
                hpElement.className = 'monster-hp';
                hpElement.textContent = monster.hp;
                
                monsterElement.appendChild(hpElement);
                cell.appendChild(monsterElement);
            }
            
            monsterAreaElement.appendChild(cell);
        }
    }
    
    // 恢复所有射弹元素
    existingBullets.forEach(bullet => {
        monsterAreaElement.appendChild(bullet);
    });
}

// 统一发射所有射弹
function fireAllBullets(bullets) {
    let maxDuration = 0;
    const allPromises = [];
    
    // 发射所有普通射弹，每个射弹独立处理未命中情况
    bullets.forEach(({ col, color, row }) => {
        const { promise, duration } = fireBullet(col, color, row);
        maxDuration = Math.max(maxDuration, duration);
        
        // 创建一个链式Promise，等待射弹完成后再处理追踪
        const bulletChain = promise.then(result => {
            if (!result.hit && gameState.upgrades.skill2 > 0) {
                // 创建追踪弹，从子弹消失的位置发射
                return createTrackingBullet(result.endX, result.endY);
            }
            return Promise.resolve();
        });
        
        allPromises.push(bulletChain);
    });
    
    // 返回一个Promise，等待所有射弹和追踪弹完成
    return {
        promise: Promise.all(allPromises).then(() => {
            // 所有射弹和追踪弹完成后更新显示
            renderMonsters();
        }),
        maxDuration: maxDuration + 500
    };
}

// 发射单个子弹
function fireBullet(col, color, row) {
    // 获取属性信息
    const elementType = CONFIG.ELEMENT_TYPES[color];
    
    // 创建子弹元素
    const bullet = document.createElement('div');
    bullet.className = 'bullet';
    bullet.style.backgroundColor = color;
    bullet.style.boxShadow = `0 0 10px ${color}, 0 0 20px ${color}`;
    bullet.dataset.element = color; // 存储属性类型
    
    // 添加属性图标
    const icon = document.createElement('span');
    icon.textContent = elementType.icon;
    icon.style.cssText = `
        position: absolute;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        font-size: 8px;
        pointer-events: none;
    `;
    bullet.appendChild(icon);
    
    // 计算起始位置
    const gridRect = gridElement.getBoundingClientRect();
    const monsterAreaRect = monsterAreaElement.getBoundingClientRect();
    const cellWidth = gridRect.width / CONFIG.COLS;
    const gridCellHeight = gridRect.height / CONFIG.ROWS;
    
    const startX = col * cellWidth + cellWidth / 2 - 6;
    // 根据球所在的行计算Y坐标
    const startY = gridRect.top - monsterAreaRect.top + row * gridCellHeight + gridCellHeight / 2;
    
    bullet.style.left = `${startX}px`;
    bullet.style.top = `${startY}px`;
    
    monsterAreaElement.appendChild(bullet);
    
    const targetY = -50;
    const bulletSpeed = 500;
    const distance = Math.abs(startY - targetY);
    const duration = (distance / bulletSpeed) * 1000;
    
    const startTime = Date.now();
    const monsterCellHeight = monsterAreaRect.height / CONFIG.MONSTER_ROWS;
    let bulletAlive = true;
    let hitTarget = false;
    let endX = startX + 6; // 记录子弹消失时的X位置（中心点）
    let endY = targetY; // 记录子弹消失时的Y位置
    
    const promise = new Promise((resolve) => {
        function animateBullet() {
            if (!bulletAlive) return;
            
            const elapsed = Date.now() - startTime;
            const progress = Math.min(elapsed / duration, 1);
            
            const currentY = startY - (startY - targetY) * progress;
            bullet.style.top = `${currentY}px`;
            
            if (!bullet.dataset.hit) {
                for (let row = CONFIG.MONSTER_ROWS - 1; row >= 0; row--) {
                    if (gameState.monsters[row][col]) {
                        const monsterY = row * monsterCellHeight + monsterCellHeight / 2;
                        if (currentY <= monsterY) {
                            bullet.dataset.hit = 'true';
                            hitTarget = true;
                            endY = currentY; // 记录命中时的Y位置
                            hitMonster(row, col, bullet);
                            bulletAlive = false;
                            bullet.remove();
                            resolve({ hit: true, endX, endY });
                            return;
                        }
                        break;
                    }
                }
            }
            
            if (progress < 1) {
                requestAnimationFrame(animateBullet);
            } else {
                bulletAlive = false;
                endY = currentY; // 记录未命中时的最终Y位置
                bullet.remove();
                resolve({ hit: false, endX, endY });
            }
        }
        
        animateBullet();
    });
    
    return { promise, duration };
}

// 创建追踪弹(数据回收技能)
function createTrackingBullet(startX, startY) {
    return new Promise((resolve) => {
        // 创建追踪弹元素
        const bullet = document.createElement('div');
        bullet.className = 'bullet tracking-bullet';
        bullet.style.cssText = `
            position: absolute;
            width: 16px;
            height: 16px;
            border-radius: 50%;
            z-index: 100;
            pointer-events: none;
            background: linear-gradient(45deg, #ff00ff, #00ffff, #ffff00, #00ff00);
            background-size: 400% 400%;
            animation: gradientShift 0.5s ease infinite;
            box-shadow: 0 0 20px rgba(255, 0, 255, 0.8), 0 0 40px rgba(0, 255, 255, 0.6);
            border: 2px solid #fff;
        `;
        
        // 使用传入的起始位置（子弹消失的位置）
        bullet.style.left = `${startX - 8}px`;
        bullet.style.top = `${startY}px`;
        
        monsterAreaElement.appendChild(bullet);
        
        // 追踪逻辑
        let currentTarget = null;
        let isTracking = true;
        
        function findNewTarget() {
            const aliveMonsters = [];
            for (let row = 0; row < CONFIG.MONSTER_ROWS; row++) {
                for (let col = 0; col < CONFIG.COLS; col++) {
                    if (gameState.monsters[row][col]) {
                        aliveMonsters.push({ row, col });
                    }
                }
            }
            
            if (aliveMonsters.length === 0) {
                return null;
            }
            
            return aliveMonsters[Math.floor(Math.random() * aliveMonsters.length)];
        }
        
        function animateTracking() {
            if (!isTracking) return;
            
            // 检查当前目标是否还存活
            if (!currentTarget || !gameState.monsters[currentTarget.row] || !gameState.monsters[currentTarget.row][currentTarget.col]) {
                currentTarget = findNewTarget();
                
                if (!currentTarget) {
                    // 没有目标了，移除子弹
                    bullet.remove();
                    resolve();
                    return;
                }
            }
            
            // 计算目标位置
            const monsterAreaRect = monsterAreaElement.getBoundingClientRect();
            const cellHeight = monsterAreaRect.height / CONFIG.MONSTER_ROWS;
            const cellWidth = monsterAreaRect.width / CONFIG.COLS;
            
            const targetX = currentTarget.col * cellWidth + cellWidth / 2;
            const targetY = currentTarget.row * cellHeight + cellHeight / 2;
            
            // 获取当前位置
            const currentX = parseFloat(bullet.style.left) + 8;
            const currentY = parseFloat(bullet.style.top) + 8;
            
            // 计算方向
            const dx = targetX - currentX;
            const dy = targetY - currentY;
            const distance = Math.sqrt(dx * dx + dy * dy);
            
            // 如果接近目标，命中
            if (distance < 20) {
                // 命中目标 - 追踪弹使用随机属性
                const randomColor = CONFIG.COLORS[Math.floor(Math.random() * CONFIG.COLORS.length)];
                hitMonster(currentTarget.row, currentTarget.col, null, randomColor);
                bullet.remove();
                isTracking = false;
                resolve();
                return;
            }
            
            // 移动子弹
            const speed = 8;
            const moveX = (dx / distance) * speed;
            const moveY = (dy / distance) * speed;
            
            bullet.style.left = `${currentX + moveX - 8}px`;
            bullet.style.top = `${currentY + moveY - 8}px`;
            
            requestAnimationFrame(animateTracking);
        }
        
        // 开始追踪
        currentTarget = findNewTarget();
        if (currentTarget) {
            animateTracking();
        } else {
            bullet.remove();
            resolve();
        }
    });
}

// 攻击怪物
function hitMonster(row, col, bullet, elementColor = null) {
    const monster = gameState.monsters[row][col];
    if (!monster) return;
    
    // 获取属性类型（从子弹或参数获取）
    let element = elementColor;
    if (!element && bullet && bullet.dataset) {
        element = bullet.dataset.element;
    }
    
    // 创建属性伤害特效
    if (element) {
        const elementType = CONFIG.ELEMENT_TYPES[element];
        const cells = monsterAreaElement.querySelectorAll('.monster-cell');
        const cellIndex = row * CONFIG.COLS + col;
        const cell = cells[cellIndex];
        
        if (cell) {
            const damageEffect = document.createElement('div');
            damageEffect.textContent = `${elementType.icon} -1`;
            damageEffect.style.cssText = `
                position: absolute;
                top: 50%;
                left: 50%;
                transform: translate(-50%, -50%);
                color: ${element};
                font-size: 1.2rem;
                font-weight: bold;
                text-shadow: 0 0 10px ${element}, 0 0 20px ${element};
                pointer-events: none;
                z-index: 200;
                animation: damageFloat 0.8s ease-out forwards;
            `;
            cell.appendChild(damageEffect);
            
            setTimeout(() => {
                damageEffect.remove();
            }, 800);
        }
    }
    
    monster.hp--;
    
    if (monster.hp <= 0) {
        // 怪物死亡 - 立即从数据中移除，不影响后续射弹判定
        gameState.monsters[row][col] = null;
        // 击杀怪物增加击杀数和少量金币
        gameState.currentGameKills++;
        gameState.coins += 1;
        updateScore();
    }
    
    // 延迟更新显示，避免影响其他射弹的动画
    // 使用requestAnimationFrame确保在下一帧更新
    requestAnimationFrame(() => {
        renderMonsters();
    });
}

// 检查游戏结束
function checkGameOver() {
    // 检查第6行（索引5）是否有怪物准备攻击
    const bottomRow = CONFIG.MONSTER_ROWS - 1;
    let hasWarningMonsters = false;
    const attackingMonsters = [];
    
    // 检查是否有怪物在警告状态（第6行）
    for (let col = 0; col < CONFIG.COLS; col++) {
        const monster = gameState.monsters[bottomRow][col];
        if (monster) {
            hasWarningMonsters = true;
            // 如果怪物已经标记为准备攻击，则执行攻击
            if (monster.readyToAttack) {
                attackingMonsters.push({ row: bottomRow, col, damage: monster.hp });
            } else {
                // 第一次到达第6行，标记为准备攻击
                monster.readyToAttack = true;
            }
        }
    }
    
    // 如果有怪物要攻击，执行攻击动画和伤害
    if (attackingMonsters.length > 0) {
        executeMonsterAttacks(attackingMonsters);
    } else if (!hasWarningMonsters) {
        // 如果没有警告怪物，直接解锁回合
        gameState.isRoundLocked = false;
    } else {
        // 只有警告状态，没有攻击，解锁回合
        gameState.isRoundLocked = false;
    }
    
    // 返回是否有怪物在警告状态
    return hasWarningMonsters;
}

// 执行所有怪物的攻击（批量处理）
function executeMonsterAttacks(attackingMonsters) {
    if (attackingMonsters.length === 0) return;
    
    let totalDamage = 0;
    const attackPromises = [];
    
    // 为每个攻击的怪物播放动画
    attackingMonsters.forEach(({ row, col, damage }) => {
        const monster = gameState.monsters[row][col];
        if (!monster) return;
        
        totalDamage += damage;
        
        // 获取怪物元素
        const cells = monsterAreaElement.querySelectorAll('.monster-cell');
        const cellIndex = row * CONFIG.COLS + col;
        const cell = cells[cellIndex];
        const monsterElement = cell ? cell.querySelector('.monster') : null;
        
        // 创建Promise确保动画时间
        const attackPromise = new Promise((resolve) => {
            if (monsterElement) {
                // 播放攻击动画
                monsterElement.style.animation = 'monsterAttack 0.5s ease-out forwards';
                
                // 监听动画结束事件
                monsterElement.addEventListener('animationend', () => {
                    // 删除怪物数据
                    gameState.monsters[row][col] = null;
                    resolve();
                }, { once: true });
            } else {
                // 如果没有找到元素，直接删除数据并resolve
                gameState.monsters[row][col] = null;
                setTimeout(resolve, 500);
            }
        });
        
        attackPromises.push(attackPromise);
    });
    
    // 确保至少有一个Promise
    if (attackPromises.length === 0) {
        attackPromises.push(Promise.resolve());
    }
    
    // 等待所有攻击动画完成后再扣血和判定游戏结束
    Promise.all(attackPromises).then(() => {
        // 对玩家造成总伤害
        gameState.playerHp = Math.max(0, gameState.playerHp - totalDamage);
        updateScore();
        
        // 更新显示（此时怪物数据已被删除）
        renderMonsters();
        
        // 检查玩家是否死亡
        if (gameState.playerHp <= 0) {
            gameOver();
        } else {
            // 如果玩家没死，解锁回合
            gameState.isRoundLocked = false;
        }
    });
}

// 游戏结束
function gameOver() {
    // 防止重复调用
    if (gameState.isGameOver) return;
    
    gameState.isGameOver = true;
    
    // 游戏结束后显示商店按钮并更新按钮状态
    shopBtn.style.display = 'block';
    updateEndGameButton();
    
    // 计算本局奖励：击杀数 * 5 + 回合数 * 2
    const earnedCoins = gameState.currentGameKills * 5 + gameState.currentGameRounds * 2;
    gameState.totalCoins += earnedCoins;
    localStorage.setItem('totalCoins', gameState.totalCoins.toString());
    
    // 创建游戏结束界面
    const overlay = document.createElement('div');
    overlay.className = 'game-over-overlay';
    
    const panel = document.createElement('div');
    panel.className = 'game-over-panel';
    
    const title = document.createElement('h2');
    title.textContent = 'SYSTEM TERMINATED';
    
    const statsText = document.createElement('div');
    statsText.innerHTML = `
        <p style="margin: 10px 0;">消灭单元：${gameState.currentGameKills} 个</p>
        <p style="margin: 10px 0;">存活回合：${gameState.currentGameRounds} 回合</p>
        <p style="margin: 10px 0; font-size: 1.8rem; color: #FFD700;">💎 获得信用点：${earnedCoins}</p>
        <p style="margin: 10px 0;">总信用点：${gameState.totalCoins}</p>
    `;
    
    const btnContainer = document.createElement('div');
    btnContainer.style.display = 'flex';
    btnContainer.style.gap = '15px';
    btnContainer.style.marginTop = '20px';
    
    const restartBtn = document.createElement('button');
    restartBtn.textContent = '🔄 RESTART';
    restartBtn.addEventListener('click', () => {
        resetGame();
    });
    
    const shopBtnElement = document.createElement('button');
    shopBtnElement.textContent = '💎 UPGRADE';
    shopBtnElement.style.background = 'rgba(255, 0, 128, 0.1)';
    shopBtnElement.style.borderColor = '#ff0080';
    shopBtnElement.style.color = '#ff0080';
    shopBtnElement.addEventListener('click', () => {
        overlay.remove();
        showShop();
    });
    
    btnContainer.appendChild(restartBtn);
    btnContainer.appendChild(shopBtnElement);
    
    panel.appendChild(title);
    panel.appendChild(statsText);
    panel.appendChild(btnContainer);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
}

// 显示商店
function showShop() {
    const overlay = document.createElement('div');
    overlay.className = 'game-over-overlay';
    
    const panel = document.createElement('div');
    panel.className = 'game-over-panel';
    panel.style.maxWidth = '500px';
    
    const title = document.createElement('h2');
    title.textContent = '💎 UPGRADE STATION';
    
    const coinsDisplay = document.createElement('p');
    coinsDisplay.style.fontSize = '1.5rem';
    coinsDisplay.style.color = '#FFD700';
    coinsDisplay.textContent = `💎 信用点：${gameState.totalCoins}`;
    
    // 创建滚动容器
    const scrollContainer = document.createElement('div');
    scrollContainer.className = 'shop-scroll-container';
    
    // 升级项目列表
    const upgrades = [
        {
            id: 'maxHp',
            name: 'HP CORE UPGRADE',
            icon: '❤️',
            description: '增加1点HP上限，购买后立即恢复满血',
            baseCost: 50,
            currentLevel: gameState.upgrades.maxHp,
            maxLevel: 999, // 无限升级
            locked: false
        },
        {
            id: 'skill1',
            name: '量子计算',
            icon: '⚡',
            description: '当且仅当消除一个球时，消除四个未被选中的随机球',
            baseCost: 100,
            currentLevel: gameState.upgrades.skill1,
            maxLevel: 1, // 只有一级
            locked: false
        },
        {
            id: 'skill2',
            name: '数据回收',
            icon: '🔷',
            description: '当射弹未命中敌人时，对一个随机敌人造成一点伤害',
            baseCost: 150,
            currentLevel: gameState.upgrades.skill2,
            maxLevel: 1, // 只有一级
            locked: false
        },
        {
            id: 'skill3',
            name: '数据同步',
            icon: '🔶',
            description: '当主动消除球时，使面板上三个随机非本次主动消除颜色的球变成消除的球的颜色',
            baseCost: 200,
            currentLevel: gameState.upgrades.skill3,
            maxLevel: 1, // 只有一级
            locked: false
        },
        {
            id: 'skill4',
            name: 'SKILL MODULE 4',
            icon: '💠',
            description: '系统模块未激活 | MODULE LOCKED',
            baseCost: 500,
            currentLevel: gameState.upgrades.skill4,
            maxLevel: 1,
            locked: true
        },
        {
            id: 'skill5',
            name: 'SKILL MODULE 5',
            icon: '🔹',
            description: '系统模块未激活 | MODULE LOCKED',
            baseCost: 600,
            currentLevel: gameState.upgrades.skill5,
            maxLevel: 1,
            locked: true
        }
    ];
    
    upgrades.forEach(upgrade => {
        const cost = upgrade.baseCost + upgrade.currentLevel * 20;
        const isMaxLevel = upgrade.currentLevel >= upgrade.maxLevel;
        
        const upgradeItem = document.createElement('div');
        upgradeItem.className = 'shop-item';
        if (upgrade.locked || isMaxLevel) {
            upgradeItem.classList.add('shop-item-locked');
        }
        
        const info = document.createElement('div');
        info.className = 'shop-item-info';
        info.innerHTML = `
            <div class="shop-item-title">${upgrade.icon} ${upgrade.name} ${upgrade.locked ? '' : isMaxLevel ? 'MAX' : 'Lv.' + upgrade.currentLevel}</div>
            <div class="shop-item-desc">${upgrade.description}</div>
        `;
        
        const buyBtn = document.createElement('button');
        if (upgrade.locked) {
            buyBtn.textContent = '🔒 LOCKED';
        } else if (isMaxLevel) {
            buyBtn.textContent = '✅ 已满级';
        } else {
            buyBtn.textContent = `${cost} 💎`;
        }
        
        buyBtn.style.cssText = `
            padding: 10px 20px;
            background: rgba(0, 255, 255, 0.1);
            color: #00ffff;
            border: 2px solid #00ffff;
            border-radius: 5px;
            cursor: pointer;
            font-weight: bold;
            font-size: 1rem;
            white-space: nowrap;
            box-shadow: 0 0 10px rgba(0, 255, 255, 0.5);
            transition: all 0.3s ease;
        `;
        
        if (upgrade.locked || isMaxLevel || gameState.totalCoins < cost) {
            buyBtn.disabled = true;
            buyBtn.style.opacity = '0.5';
            buyBtn.style.cursor = 'not-allowed';
        } else {
            buyBtn.addEventListener('click', () => {
                gameState.totalCoins -= cost;
                gameState.upgrades[upgrade.id]++;
                
                // 如果购买的是生命值上限，立即刷新当前生命值和最大生命值
                if (upgrade.id === 'maxHp') {
                    gameState.maxHp = 5 + gameState.upgrades.maxHp;
                    gameState.playerHp = gameState.maxHp; // 购买后满血
                    updateScore();
                }
                
                localStorage.setItem('totalCoins', gameState.totalCoins.toString());
                localStorage.setItem('upgrades', JSON.stringify(gameState.upgrades));
                overlay.remove();
                showShop(); // 刷新商店
            });
        }
        
        upgradeItem.appendChild(info);
        upgradeItem.appendChild(buyBtn);
        scrollContainer.appendChild(upgradeItem);
    });
    
    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'EXIT';
    closeBtn.style.cssText = `
        margin-top: 20px;
        padding: 12px 30px;
        background: rgba(255, 0, 128, 0.1);
        color: #ff0080;
        border: 2px solid #ff0080;
        border-radius: 5px;
        cursor: pointer;
        font-weight: bold;
        font-size: 1rem;
        box-shadow: 0 0 10px rgba(255, 0, 128, 0.5);
        transition: all 0.3s ease;
    `;
    closeBtn.addEventListener('click', () => {
        overlay.remove();
    });
    
    panel.appendChild(title);
    panel.appendChild(coinsDisplay);
    panel.appendChild(scrollContainer);
    panel.appendChild(closeBtn);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
}

// 显示GM面板
function showGMPanel() {
    const overlay = document.createElement('div');
    overlay.className = 'game-over-overlay';
    
    const panel = document.createElement('div');
    panel.className = 'game-over-panel';
    panel.style.maxWidth = '400px';
    
    const title = document.createElement('h2');
    title.textContent = '🔧 GM PANEL';
    title.style.fontSize = '2rem';
    
    const description = document.createElement('p');
    description.textContent = 'Game Master Control Panel';
    description.style.color = 'rgba(255, 255, 255, 0.7)';
    description.style.marginBottom = '30px';
    
    const coinsDisplay = document.createElement('p');
    coinsDisplay.style.fontSize = '1.3rem';
    coinsDisplay.style.color = '#FFD700';
    coinsDisplay.style.marginBottom = '20px';
    coinsDisplay.textContent = `💎 当前信用点：${gameState.totalCoins}`;
    
    const addCoinsBtn = document.createElement('button');
    addCoinsBtn.textContent = '💰 获得 1000 信用点';
    addCoinsBtn.style.cssText = `
        padding: 15px 30px;
        background: rgba(148, 0, 211, 0.2);
        color: #9400D3;
        border: 2px solid #9400D3;
        border-radius: 5px;
        cursor: pointer;
        font-weight: bold;
        font-size: 1.1rem;
        box-shadow: 0 0 15px rgba(148, 0, 211, 0.6);
        transition: all 0.3s ease;
        margin-bottom: 15px;
        width: 100%;
    `;
    
    addCoinsBtn.addEventListener('click', () => {
        gameState.totalCoins += 1000;
        localStorage.setItem('totalCoins', gameState.totalCoins.toString());
        coinsDisplay.textContent = `💎 当前信用点：${gameState.totalCoins}`;
        
        // 添加视觉反馈
        addCoinsBtn.textContent = '✅ 已添加！';
        setTimeout(() => {
            addCoinsBtn.textContent = '💰 获得 1000 信用点';
        }, 500);
    });
    
    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'EXIT';
    closeBtn.style.cssText = `
        padding: 12px 30px;
        background: rgba(255, 0, 128, 0.1);
        color: #ff0080;
        border: 2px solid #ff0080;
        border-radius: 5px;
        cursor: pointer;
        font-weight: bold;
        font-size: 1rem;
        box-shadow: 0 0 10px rgba(255, 0, 128, 0.5);
        transition: all 0.3s ease;
        width: 100%;
    `;
    closeBtn.addEventListener('click', () => {
        overlay.remove();
    });
    
    panel.appendChild(title);
    panel.appendChild(description);
    panel.appendChild(coinsDisplay);
    panel.appendChild(addCoinsBtn);
    panel.appendChild(closeBtn);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);
}

// 加载保存的升级数据
const savedUpgrades = localStorage.getItem('upgrades');
if (savedUpgrades) {
    gameState.upgrades = JSON.parse(savedUpgrades);
}

// 初始化游戏
initGrid();
updateEndGameButton();