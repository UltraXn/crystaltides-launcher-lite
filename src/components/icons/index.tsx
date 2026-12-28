import React from 'react';
import {
  ArrowCounterClockwiseIcon as PhArrowCounterClockwise,
  ArrowElbowDownLeftIcon as PhArrowElbowDownLeft,
  ArrowLeftIcon as PhArrowLeft,
  ArrowLineDownIcon as PhArrowLineDown,
  ArrowLineUpIcon as PhArrowLineUp,
  ArrowRightIcon as PhArrowRight,
  ArrowSquareOutIcon as PhArrowSquareOut,
  ArrowsClockwiseIcon as PhArrowsClockwise,
  ArrowsInSimpleIcon as PhArrowsInSimple,
  ArrowsLeftRightIcon as PhArrowsLeftRight,
  ArrowsOutCardinalIcon as PhArrowsOutCardinal,
  ArrowsOutSimpleIcon as PhArrowsOutSimple,
  BookOpenIcon as PhBookOpen,
  CaretDownIcon as PhCaretDown,
  CaretUpIcon as PhCaretUp,
  ChatCircleDotsIcon as PhChatCircleDots,
  CheckCircleIcon as PhCheckCircle,
  CheckIcon as PhCheck,
  CircleNotchIcon as PhCircleNotch,
  ClockIcon as PhClock,
  CloudLightningIcon as PhCloudLightning,
  CodeIcon as PhCode,
  ColumnsIcon as PhColumns,
  CompassIcon as PhCompass,
  CopyIcon as PhCopy,
  CpuIcon as PhCpu,
  CubeIcon as PhCube,
  DatabaseIcon as PhDatabase,
  DotsSixIcon as PhDotsSix,
  DotsSixVerticalIcon as PhDotsSixVertical,
  DownloadSimpleIcon as PhDownloadSimple,
  EyeIcon as PhEye,
  EyeSlashIcon as PhEyeSlash,
  EyedropperIcon as PhEyedropper,
  FeatherIcon as PhFeather,
  FileTextIcon as PhFileText,
  FilmStripIcon as PhFilmStrip,
  FlameIcon as PhFlame,
  FolderIcon as PhFolder,
  FolderOpenIcon as PhFolderOpen,
  FolderSimplePlusIcon as PhFolderSimplePlus,
  GameControllerIcon as PhGameController,
  GearSixIcon as PhGearSix,
  GlobeIcon as PhGlobe,
  GridFourIcon as PhGridFour,
  HardDriveIcon as PhHardDrive,
  ImageIcon as PhImage,
  InfoIcon as PhInfo,
  LightbulbIcon as PhLightbulb,
  LightningIcon as PhLightning,
  LinkSimpleIcon as PhLinkSimple,
  LockIcon as PhLock,
  MagnifyingGlassIcon as PhMagnifyingGlass,
  MinusIcon as PhMinus,
  MonitorIcon as PhMonitor,
  PaletteIcon as PhPalette,
  PaperPlaneTiltIcon as PhPaperPlaneTilt,
  PencilSimpleIcon as PhPencilSimple,
  PlayIcon as PhPlay,
  PlusIcon as PhPlus,
  PowerIcon as PhPower,
  ProhibitIcon as PhProhibit,
  PulseIcon as PhPulse,
  PuzzlePieceIcon as PhPuzzlePiece,
  RocketIcon as PhRocket,
  ShieldCheckIcon as PhShieldCheck,
  ShieldIcon as PhShield,
  ShieldWarningIcon as PhShieldWarning,
  ShoppingBagIcon as PhShoppingBag,
  SignOutIcon as PhSignOut,
  SlidersHorizontalIcon as PhSlidersHorizontal,
  SparkleIcon as PhSparkle,
  SpeakerHighIcon as PhSpeakerHigh,
  SpeakerSlashIcon as PhSpeakerSlash,
  SquareIcon as PhSquare,
  StackIcon as PhStack,
  SwordIcon as PhSword,
  TelevisionIcon as PhTelevision,
  TerminalWindowIcon as PhTerminalWindow,
  TextTIcon as PhTextT,
  TrashIcon as PhTrash,
  UploadSimpleIcon as PhUploadSimple,
  UserIcon as PhUser,
  UsersIcon as PhUsers,
  VideoCameraIcon as PhVideoCamera,
  WarningCircleIcon as PhWarningCircle,
  WarningIcon as PhWarning,
  WarningOctagonIcon as PhWarningOctagon,
  WifiSlashIcon as PhWifiSlash,
  XIcon as PhX,
  type Icon,
  type IconProps,
  type IconWeight,
} from '@phosphor-icons/react';

/**
 * Único punto de entrada de iconos del launcher (Phosphor, licencia MIT).
 * Dos tonos por defecto; los glifos sin superficie (flechas, aspa, visto) van en
 * trazo grueso, porque su versión en dos tonos dibuja un cuadro detrás.
 */
const icon = (Glyph: Icon, weight: IconWeight = 'duotone') => {
  const LauncherIcon: React.FC<IconProps> = ({ size = 24, ...props }) => (
    <Glyph size={size} weight={weight} aria-hidden="true" {...props} />
  );
  return LauncherIcon;
};

export const Activity = icon(PhPulse, 'bold');
export const AlertCircle = icon(PhWarningCircle);
export const AlertOctagon = icon(PhWarningOctagon);
export const AlertTriangle = icon(PhWarning);
export const ArrowDownToLine = icon(PhArrowLineDown, 'bold');
export const ArrowLeft = icon(PhArrowLeft, 'bold');
export const ArrowLeftRight = icon(PhArrowsLeftRight, 'bold');
export const ArrowRight = icon(PhArrowRight, 'bold');
export const ArrowRightLeft = icon(PhArrowsLeftRight, 'bold');
export const ArrowUpToLine = icon(PhArrowLineUp, 'bold');
export const Ban = icon(PhProhibit);
export const BookOpen = icon(PhBookOpen);
export const Box = icon(PhCube);
export const Check = icon(PhCheck, 'bold');
export const CheckCircle2 = icon(PhCheckCircle);
export const ChevronDown = icon(PhCaretDown, 'bold');
export const ChevronUp = icon(PhCaretUp, 'bold');
export const Clock = icon(PhClock);
export const CloudLightning = icon(PhCloudLightning);
export const Code = icon(PhCode, 'bold');
export const Code2 = icon(PhCode, 'bold');
export const Columns = icon(PhColumns);
export const Compass = icon(PhCompass);
export const Copy = icon(PhCopy);
export const Cpu = icon(PhCpu);
export const Database = icon(PhDatabase);
export const Download = icon(PhDownloadSimple);
export const ExternalLink = icon(PhArrowSquareOut);
export const Eye = icon(PhEye);
export const EyeOff = icon(PhEyeSlash);
export const Feather = icon(PhFeather);
export const FileText = icon(PhFileText);
export const Film = icon(PhFilmStrip);
export const Flame = icon(PhFlame);
export const Folder = icon(PhFolder);
export const FolderDown = icon(PhFolderSimplePlus);
export const FolderOpen = icon(PhFolderOpen);
export const Gamepad2 = icon(PhGameController);
export const Globe = icon(PhGlobe);
export const Grid = icon(PhGridFour);
export const GripHorizontal = icon(PhDotsSix, 'bold');
export const GripVertical = icon(PhDotsSixVertical, 'bold');
export const HardDrive = icon(PhHardDrive);
export const Image = icon(PhImage);
export const Info = icon(PhInfo);
export const Layers = icon(PhStack);
export const Lightbulb = icon(PhLightbulb);
export const Link = icon(PhLinkSimple, 'bold');
export const Loader2 = icon(PhCircleNotch, 'bold');
export const Lock = icon(PhLock);
export const LogOut = icon(PhSignOut);
export const Maximize2 = icon(PhArrowsOutSimple, 'bold');
export const MessageSquare = icon(PhChatCircleDots);
export const Minimize2 = icon(PhArrowsInSimple, 'bold');
export const Minus = icon(PhMinus, 'bold');
export const Monitor = icon(PhMonitor);
export const Move = icon(PhArrowsOutCardinal, 'bold');
export const Palette = icon(PhPalette);
export const Pencil = icon(PhPencilSimple);
export const Pipette = icon(PhEyedropper);
export const Play = icon(PhPlay);
export const Plus = icon(PhPlus, 'bold');
export const Power = icon(PhPower);
export const Puzzle = icon(PhPuzzlePiece);
export const RefreshCw = icon(PhArrowsClockwise, 'bold');
export const Rocket = icon(PhRocket);
export const RotateCcw = icon(PhArrowCounterClockwise, 'bold');
export const Search = icon(PhMagnifyingGlass);
export const Send = icon(PhPaperPlaneTilt);
export const Settings = icon(PhGearSix);
export const Shield = icon(PhShield);
export const ShieldAlert = icon(PhShieldWarning);
export const ShieldCheck = icon(PhShieldCheck);
export const ShoppingBag = icon(PhShoppingBag);
export const Sliders = icon(PhSlidersHorizontal);
export const Sparkles = icon(PhSparkle);
export const Square = icon(PhSquare);
export const Sword = icon(PhSword);
export const Terminal = icon(PhTerminalWindow);
export const Trash2 = icon(PhTrash);
export const Tv = icon(PhTelevision);
export const Type = icon(PhTextT, 'bold');
export const Upload = icon(PhUploadSimple);
export const User = icon(PhUser);
export const Users = icon(PhUsers);
export const Video = icon(PhVideoCamera);
export const Volume2 = icon(PhSpeakerHigh);
export const VolumeX = icon(PhSpeakerSlash);
export const WifiOff = icon(PhWifiSlash);
export const WrapText = icon(PhArrowElbowDownLeft, 'bold');
export const X = icon(PhX, 'bold');
export const Zap = icon(PhLightning);
