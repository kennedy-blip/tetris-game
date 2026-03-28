import { useState, useEffect, useCallback, useRef } from 'react';

// Constants
const COLS = 10;
const ROWS = 20;

type PieceType = 'I' | 'J' | 'L' | 'O' | 'S' | 'T' | 'Z';

interface TetrominoData {
  shape: number[][];
  color: string;
  glow: string;
}

const TETROMINOES: Record<PieceType, TetrominoData> = {
  I: { shape: [[0, 0, 0, 0], [1, 1, 1, 1], [0, 0, 0, 0], [0, 0, 0, 0]], color: 'bg-cyan-500', glow: 'shadow-cyan-500/50' },
  J: { shape: [[1, 0, 0], [1, 1, 1], [0, 0, 0]], color: 'bg-blue-600', glow: 'shadow-blue-600/50' },
  L: { shape: [[0, 0, 1], [1, 1, 1], [0, 0, 0]], color: 'bg-orange-500', glow: 'shadow-orange-500/50' },
  O: { shape: [[1, 1], [1, 1]], color: 'bg-yellow-500', glow: 'shadow-yellow-500/50' },
  S: { shape: [[0, 1, 1], [1, 1, 0], [0, 0, 0]], color: 'bg-green-500', glow: 'shadow-green-500/50' },
  T: { shape: [[0, 1, 0], [1, 1, 1], [0, 0, 0]], color: 'bg-purple-600', glow: 'shadow-purple-600/50' },
  Z: { shape: [[1, 1, 0], [0, 1, 1], [0, 0, 0]], color: 'bg-red-500', glow: 'shadow-red-500/50' }
};

const LEVEL_SPEEDS = [
  800, 720, 630, 550, 470, 380, 300, 220, 130, 100, 80, 80, 80, 70, 70, 70, 50, 50, 50, 30
];

const generateBag = (): PieceType[] => {
  const pieces: PieceType[] = ['I', 'J', 'L', 'O', 'S', 'T', 'Z'];
  for (let i = pieces.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
  }
  return pieces;
};

const createGrid = (): (0 | PieceType)[][] => Array.from({ length: ROWS }, () => Array(COLS).fill(0));

interface Piece {
  type: PieceType;
  shape: number[][];
  color: string;
  glow: string;
  x: number;
  y: number;
}

export default function App() {
  const [grid, setGrid] = useState<(0 | PieceType)[][]>(createGrid);
  const [currentPiece, setCurrentPiece] = useState<Piece | null>(null);
  const [nextQueue, setNextQueue] = useState<PieceType[]>([]);
  const [holdPiece, setHoldPiece] = useState<PieceType | null>(null);
  const [canHold, setCanHold] = useState(true);
  const [score, setScore] = useState(0);
  const [lines, setLines] = useState(0);
  const [level, setLevel] = useState(1);
  const [gameOver, setGameOver] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [speed, setSpeed] = useState(LEVEL_SPEEDS[0]);
  const [ghostY, setGhostY] = useState(0);

  const gameLoop = useRef<any>(null);
  const gridRef = useRef(grid);
  const currentPieceRef = useRef(currentPiece);
  const gameOverRef = useRef(gameOver);
  const isPausedRef = useRef(isPaused);

  useEffect(() => { gridRef.current = grid; }, [grid]);
  useEffect(() => { currentPieceRef.current = currentPiece; }, [currentPiece]);
  useEffect(() => { gameOverRef.current = gameOver; }, [gameOver]);
  useEffect(() => { isPausedRef.current = isPaused; }, [isPaused]);

  const checkCollision = useCallback((shape: number[][], x: number, y: number, board: (0 | PieceType)[][] = gridRef.current) => {
    for (let r = 0; r < shape.length; r++) {
      for (let c = 0; c < shape[r].length; c++) {
        if (shape[r][c] !== 0) {
          const newX = x + c;
          const newY = y + r;
          if (newX < 0 || newX >= COLS || newY >= ROWS) return true;
          if (newY >= 0 && board[newY][newX] !== 0) return true;
        }
      }
    }
    return false;
  }, []);

  const calculateGhostY = useCallback((piece: Piece, board: (0 | PieceType)[][]) => {
    let y = piece.y;
    while (!checkCollision(piece.shape, piece.x, y + 1, board)) {
      y++;
    }
    return y;
  }, [checkCollision]);

  const updateGhost = useCallback(() => {
    if (currentPieceRef.current) {
      const gy = calculateGhostY(currentPieceRef.current, gridRef.current);
      setGhostY(gy);
    }
  }, [calculateGhostY]);

  useEffect(() => {
    updateGhost();
  }, [currentPiece, grid, updateGhost]);

  const rotate = (matrix: number[][]) => {
    return matrix.map((_, i) => matrix.map(r => r[i]).reverse());
  };

  const spawnPiece = useCallback((keepHold = false) => {
    setNextQueue(prev => {
      let currentQueue = [...prev];
      if (currentQueue.length < 5) {
        currentQueue = [...currentQueue, ...generateBag()];
      }
      
      const nextType = currentQueue.shift() as PieceType;
      const pieceData = TETROMINOES[nextType];
      
      let startY = 0;
      if (nextType === 'I') startY = -1;
      
      const newPiece: Piece = {
        type: nextType,
        shape: pieceData.shape,
        color: pieceData.color,
        glow: pieceData.glow,
        x: Math.floor(COLS / 2) - Math.ceil(pieceData.shape[0].length / 2),
        y: startY
      };

      if (checkCollision(newPiece.shape, newPiece.x, newPiece.y, gridRef.current)) {
        setGameOver(true);
        if (gameLoop.current) clearInterval(gameLoop.current);
      } else {
        setCurrentPiece(newPiece);
        if (!keepHold) setCanHold(true);
      }
      
      return currentQueue;
    });
  }, [checkCollision]);

  const startNewGame = useCallback(() => {
    setGrid(createGrid());
    setNextQueue(generateBag());
    setHoldPiece(null);
    setCanHold(true);
    setScore(0);
    setLines(0);
    setLevel(1);
    setSpeed(LEVEL_SPEEDS[0]);
    setGameOver(false);
    setIsPaused(false);
    setTimeout(() => spawnPiece(), 0);
  }, [spawnPiece]);

  useEffect(() => {
    startNewGame();
    return () => { if (gameLoop.current) clearInterval(gameLoop.current); };
  }, [startNewGame]);

  const clearLines = useCallback((board: (0 | PieceType)[][]) => {
    let linesCleared = 0;
    const newGrid = board.filter(row => {
      const isFull = row.every(cell => cell !== 0);
      if (isFull) linesCleared++;
      return !isFull;
    });

    while (newGrid.length < ROWS) {
      newGrid.unshift(Array(COLS).fill(0));
    }

    if (linesCleared > 0) {
      const linePoints = [0, 100, 300, 500, 800];
      setScore(prev => prev + linePoints[linesCleared] * level);
      setLines(prev => {
        const total = prev + linesCleared;
        const newLevel = Math.floor(total / 10) + 1;
        if (newLevel !== level) {
          setLevel(newLevel);
          const newSpeed = LEVEL_SPEEDS[Math.min(newLevel - 1, LEVEL_SPEEDS.length - 1)];
          setSpeed(newSpeed);
        }
        return total;
      });
    }
    return newGrid;
  }, [level]);

  const lockPiece = useCallback(() => {
    const p = currentPieceRef.current;
    if (!p) return;

    setGrid(prev => {
      const newGrid = prev.map(row => [...row]);
      for (let r = 0; r < p.shape.length; r++) {
        for (let c = 0; c < p.shape[r].length; c++) {
          if (p.shape[r][c] !== 0) {
            const ny = p.y + r;
            const nx = p.x + c;
            if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
              newGrid[ny][nx] = p.type;
            }
          }
        }
      }
      return clearLines(newGrid);
    });
    spawnPiece();
  }, [spawnPiece, clearLines]);

  const moveDown = useCallback(() => {
    if (gameOverRef.current || isPausedRef.current) return;
    const p = currentPieceRef.current;
    if (!p) return;

    if (!checkCollision(p.shape, p.x, p.y + 1)) {
      setCurrentPiece(prev => prev ? { ...prev, y: prev.y + 1 } : null);
    } else {
      lockPiece();
    }
  }, [checkCollision, lockPiece]);

  const moveLeft = useCallback(() => {
    const p = currentPieceRef.current;
    if (p && !isPausedRef.current && !checkCollision(p.shape, p.x - 1, p.y)) {
      setCurrentPiece(prev => prev ? { ...prev, x: prev.x - 1 } : null);
    }
  }, [checkCollision]);

  const moveRight = useCallback(() => {
    const p = currentPieceRef.current;
    if (p && !isPausedRef.current && !checkCollision(p.shape, p.x + 1, p.y)) {
      setCurrentPiece(prev => prev ? { ...prev, x: prev.x + 1 } : null);
    }
  }, [checkCollision]);

  const rotatePiece = useCallback(() => {
    const p = currentPieceRef.current;
    if (!p || isPausedRef.current) return;

    const rotatedShape = rotate(p.shape);
    
    // Basic wall kick attempts
    const attempts = [
      { dx: 0, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 1, dy: 0 },
      { dx: 0, dy: -1 },
      { dx: -2, dy: 0 },
      { dx: 2, dy: 0 }
    ];

    for (const attempt of attempts) {
      if (!checkCollision(rotatedShape, p.x + attempt.dx, p.y + attempt.dy)) {
        setCurrentPiece(prev => prev ? {
          ...prev,
          shape: rotatedShape,
          x: prev.x + attempt.dx,
          y: prev.y + attempt.dy
        } : null);
        return;
      }
    }
  }, [checkCollision]);

  const hardDrop = useCallback(() => {
    if (isPausedRef.current || gameOverRef.current) return;
    const p = currentPieceRef.current;
    if (!p) return;

    const targetY = calculateGhostY(p, gridRef.current);
    
    setGrid(prev => {
      const newGrid = prev.map(row => [...row]);
      for (let r = 0; r < p.shape.length; r++) {
        for (let c = 0; c < p.shape[r].length; c++) {
          if (p.shape[r][c] !== 0) {
            const ny = targetY + r;
            const nx = p.x + c;
            if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
              newGrid[ny][nx] = p.type;
            }
          }
        }
      }
      return clearLines(newGrid);
    });
    
    setScore(prev => prev + (targetY - p.y) * 2);
    spawnPiece();
  }, [calculateGhostY, spawnPiece, clearLines]);

  const toggleHold = useCallback(() => {
    if (!canHold || isPausedRef.current || gameOverRef.current) return;
    
    const p = currentPieceRef.current;
    if (!p) return;

    setCanHold(false);
    
    if (holdPiece === null) {
      setHoldPiece(p.type);
      spawnPiece(true);
    } else {
      const nextType = holdPiece;
      setHoldPiece(p.type);
      const pieceData = TETROMINOES[nextType];
      setCurrentPiece({
        type: nextType,
        shape: pieceData.shape,
        color: pieceData.color,
        glow: pieceData.glow,
        x: Math.floor(COLS / 2) - Math.ceil(pieceData.shape[0].length / 2),
        y: nextType === 'I' ? -1 : 0
      });
    }
  }, [canHold, holdPiece, spawnPiece]);

  // Game Loop
  useEffect(() => {
    if (gameLoop.current) clearInterval(gameLoop.current);
    if (!gameOver && !isPaused) {
      gameLoop.current = setInterval(moveDown, speed);
    }
    return () => { if (gameLoop.current) clearInterval(gameLoop.current); };
  }, [speed, gameOver, isPaused, moveDown]);

  // Keyboard controls
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (gameOverRef.current) return;

      switch (e.key) {
        case 'ArrowLeft':
        case 'a':
        case 'A':
          e.preventDefault();
          moveLeft();
          break;
        case 'ArrowRight':
        case 'd':
        case 'D':
          e.preventDefault();
          moveRight();
          break;
        case 'ArrowDown':
        case 's':
        case 'S':
          e.preventDefault();
          moveDown();
          break;
        case 'ArrowUp':
        case 'w':
        case 'W':
          e.preventDefault();
          rotatePiece();
          break;
        case ' ':
          e.preventDefault();
          hardDrop();
          break;
        case 'c':
        case 'C':
        case 'Shift':
          e.preventDefault();
          toggleHold();
          break;
        case 'p':
        case 'P':
          e.preventDefault();
          setIsPaused(prev => !prev);
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [moveLeft, moveRight, moveDown, rotatePiece, hardDrop, toggleHold]);

  const renderGrid = () => {
    const rendered: (0 | PieceType | string)[][] = grid.map(row => [...row]);
    
    // Render ghost piece
    if (currentPiece && !isPaused && !gameOver) {
      const p = currentPiece;
      for (let r = 0; r < p.shape.length; r++) {
        for (let c = 0; c < p.shape[r].length; c++) {
          if (p.shape[r][c] !== 0) {
            const ny = ghostY + r;
            const nx = p.x + c;
            if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
              if (rendered[ny][nx] === 0) {
                rendered[ny][nx] = `GHOST-${p.type}`;
              }
            }
          }
        }
      }
    }

    // Render active piece
    if (currentPiece && !isPaused && !gameOver) {
      const p = currentPiece;
      for (let r = 0; r < p.shape.length; r++) {
        for (let c = 0; c < p.shape[r].length; c++) {
          if (p.shape[r][c] !== 0) {
            const ny = p.y + r;
            const nx = p.x + c;
            if (ny >= 0 && ny < ROWS && nx >= 0 && nx < COLS) {
              rendered[ny][nx] = p.type;
            }
          }
        }
      }
    }

    return rendered;
  };

  const MiniGrid = ({ type }: { type: PieceType | null }) => {
    if (!type) return <div className="grid grid-cols-4 grid-rows-4 gap-0.5 w-16 h-16 bg-slate-900/50 rounded p-1" />;
    
    const piece = TETROMINOES[type];
    const shape = piece.shape;
    const gridRows = shape.length;
    const gridCols = shape[0].length;
    
    const display = Array.from({ length: 4 }, () => Array(4).fill(0));
    const offsetR = Math.floor((4 - gridRows) / 2);
    const offsetC = Math.floor((4 - gridCols) / 2);

    for (let r = 0; r < gridRows; r++) {
      for (let c = 0; c < gridCols; c++) {
        if (shape[r][c]) {
          display[r + offsetR][c + offsetC] = type;
        }
      }
    }

    return (
      <div className="grid grid-cols-4 grid-rows-4 gap-0.5 w-16 h-16 bg-slate-900/50 rounded p-1">
        {display.map((row, r) =>
          row.map((cell, c) => (
            <div
              key={`${r}-${c}`}
              className={`${cell ? TETROMINOES[cell as PieceType].color : 'bg-slate-800/30'} ${cell ? 'shadow-sm ' + TETROMINOES[cell as PieceType].glow : ''} rounded-sm`}
            />
          ))
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-gray-900 to-slate-900 flex flex-col items-center justify-center text-white p-4">
      <div className="text-center mb-6">
        <h1 className="text-4xl font-extrabold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 to-purple-500 mb-1">
          TETRIS ULTIMATE
        </h1>
        <p className="text-xs text-slate-400 uppercase tracking-wide">Built for speed and neon reflexes</p>
      </div>

      <div className="flex flex-col md:flex-row gap-6 p-6 bg-slate-800/20 backdrop-blur-xl rounded-2xl border border-slate-700/30 shadow-2xl">
        {/* Left Sidebar (Hold & Stats) */}
        <div className="flex flex-row md:flex-col gap-4 justify-between md:justify-start w-full md:w-32">
          {/* Hold Queue */}
          <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50 flex flex-col items-center">
            <span className="text-xs font-semibold text-slate-400 uppercase mb-2">Hold</span>
            <MiniGrid type={holdPiece} />
          </div>

          {/* Stats */}
          <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50 flex-1 md:flex-initial flex flex-col gap-3">
            <div>
              <div className="text-xs text-slate-400 uppercase">Score</div>
              <div className="text-xl font-bold font-mono text-cyan-400">{score}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase">Level</div>
              <div className="text-xl font-bold font-mono text-purple-400">{level}</div>
            </div>
            <div>
              <div className="text-xs text-slate-400 uppercase">Lines</div>
              <div className="text-xl font-bold font-mono text-green-400">{lines}</div>
            </div>
          </div>
        </div>

        {/* Center - Game Board */}
        <div className="relative">
          <div className="bg-slate-950/90 grid grid-cols-10 grid-rows-20 gap-px border-4 border-slate-700 rounded-lg overflow-hidden shadow-[0_0_20px_rgba(0,0,0,0.5)]">
            {renderGrid().map((row, r) =>
              row.map((cell, c) => {
                let cellClass = "bg-slate-900/50";

                if (cell !== 0) {
                  if (typeof cell === 'string' && cell.startsWith('GHOST-')) {
                    const type = cell.split('-')[1] as PieceType;
                    cellClass = `border-2 ${TETROMINOES[type].color.replace('bg-', 'border-')} bg-transparent opacity-30`;
                  } else {
                    const colorClass = TETROMINOES[cell as PieceType].color;
                    cellClass = `${colorClass} shadow-lg ${TETROMINOES[cell as PieceType].glow}`;
                  }
                }

                return (
                  <div
                    key={`${r}-${c}`}
                    className={`${cellClass} w-6 h-6 md:w-7 md:h-7 transition-all duration-100 rounded-sm`}
                  />
                );
              })
            )}
          </div>

          {/* Pause / Game Over Overlays */}
          {gameOver && (
            <div className="absolute inset-0 bg-slate-900/90 backdrop-blur-sm flex flex-col items-center justify-center rounded-lg">
              <span className="text-red-500 text-3xl font-bold mb-4 uppercase tracking-wider">Game Over</span>
              <button
                onClick={startNewGame}
                className="px-6 py-2 bg-gradient-to-r from-purple-600 to-cyan-600 rounded-full font-bold uppercase text-sm hover:from-purple-500 hover:to-cyan-500 transition shadow-lg"
              >
                Play Again
              </button>
            </div>
          )}

          {isPaused && !gameOver && (
            <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm flex flex-col items-center justify-center rounded-lg">
              <span className="text-cyan-400 text-3xl font-bold mb-4 uppercase tracking-wider">Paused</span>
              <button
                onClick={() => setIsPaused(false)}
                className="px-6 py-2 bg-gradient-to-r from-cyan-600 to-purple-600 rounded-full font-bold uppercase text-sm hover:from-cyan-500 hover:to-purple-500 transition shadow-lg"
              >
                Resume
              </button>
            </div>
          )}
        </div>

        {/* Right Sidebar (Next Queue) */}
        <div className="bg-slate-800/50 p-3 rounded-xl border border-slate-700/50 flex flex-row md:flex-col items-center gap-3 w-full md:w-24">
          <span className="text-xs font-semibold text-slate-400 uppercase mb-1 md:mb-2">Next</span>
          <div className="flex flex-row md:flex-col gap-2">
            {nextQueue.slice(0, 3).map((type, index) => (
              <MiniGrid key={index} type={type} />
            ))}
          </div>
        </div>
      </div>

      {/* Controls Guide */}
      <div className="mt-6 p-4 bg-slate-800/20 backdrop-blur-xl rounded-xl border border-slate-700/30 text-xs text-slate-400 max-w-lg w-full">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-center">
          <div><kbd className="bg-slate-700 px-2 py-1 rounded text-white">←</kbd> <kbd className="bg-slate-700 px-2 py-1 rounded text-white">→</kbd> Move</div>
          <div><kbd className="bg-slate-700 px-2 py-1 rounded text-white">↑</kbd> Rotate</div>
          <div><kbd className="bg-slate-700 px-2 py-1 rounded text-white">↓</kbd> Soft Drop</div>
          <div><kbd className="bg-slate-700 px-2 py-1 rounded text-white">Space</kbd> Hard Drop</div>
          <div><kbd className="bg-slate-700 px-2 py-1 rounded text-white">C</kbd> / <kbd className="bg-slate-700 px-2 py-1 rounded text-white">Shift</kbd> Hold</div>
          <div><kbd className="bg-slate-700 px-2 py-1 rounded text-white">P</kbd> Pause</div>
        </div>
      </div>

      {/* Mobile Controls */}
      <div className="mt-4 grid grid-cols-5 gap-2 w-full max-w-xs md:hidden">
        <button onClick={moveLeft} className="p-3 bg-slate-700 rounded-lg active:bg-slate-600 flex justify-center items-center font-bold">←</button>
        <button onClick={rotatePiece} className="p-3 bg-slate-700 rounded-lg active:bg-slate-600 flex justify-center items-center font-bold">↑</button>
        <button onClick={moveRight} className="p-3 bg-slate-700 rounded-lg active:bg-slate-600 flex justify-center items-center font-bold">→</button>
        <button onClick={moveDown} className="p-3 bg-slate-700 rounded-lg active:bg-slate-600 flex justify-center items-center font-bold">↓</button>
        <button onClick={hardDrop} className="p-3 bg-gradient-to-br from-cyan-600 to-purple-600 rounded-lg active:opacity-80 flex justify-center items-center font-bold font-mono text-xs">DROP</button>
      </div>
    </div>
  );
}
