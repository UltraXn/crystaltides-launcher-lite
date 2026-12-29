import React from 'react';
import {
  ArrowCounterClockwiseIcon as PhArrowCounterClockwise,
  ArrowLeftIcon as PhArrowLeft,
  ArrowSquareOutIcon as PhArrowSquareOut,
  ArrowsClockwiseIcon as PhArrowsClockwise,
  ArrowsOutCardinalIcon as PhArrowsOutCardinal,
  BookOpenIcon as PhBookOpen,
  CaretDownIcon as PhCaretDown,
  CaretUpIcon as PhCaretUp,
  ChatCircleDotsIcon as PhChatCircleDots,
  CheckCircleIcon as PhCheckCircle,
  CheckIcon as PhCheck,
  CircleNotchIcon as PhCircleNotch,
  CodeIcon as PhCode,
  CompassIcon as PhCompass,
  CopyIcon as PhCopy,
  CpuIcon as PhCpu,
  CubeIcon as PhCube,
  DatabaseIcon as PhDatabase,
  DotsSixVerticalIcon as PhDotsSixVertical,
  DownloadSimpleIcon as PhDownloadSimple,
  EyeIcon as PhEye,
  EyeSlashIcon as PhEyeSlash,
  EyedropperIcon as PhEyedropper,
  FeatherIcon as PhFeather,
  FileTextIcon as PhFileText,
  FlameIcon as PhFlame,
  FolderIcon as PhFolder,
  FolderOpenIcon as PhFolderOpen,
  FolderSimplePlusIcon as PhFolderSimplePlus,
  GameControllerIcon as PhGameController,
  GearSixIcon as PhGearSix,
  GlobeIcon as PhGlobe,
  ImageIcon as PhImage,
  InfoIcon as PhInfo,
  LightningIcon as PhLightning,
  LinkSimpleIcon as PhLinkSimple,
  LockIcon as PhLock,
  MagnifyingGlassIcon as PhMagnifyingGlass,
  MinusIcon as PhMinus,
  PaperPlaneTiltIcon as PhPaperPlaneTilt,
  PencilSimpleIcon as PhPencilSimple,
  PlayIcon as PhPlay,
  PlusIcon as PhPlus,
  PuzzlePieceIcon as PhPuzzlePiece,
  ShieldCheckIcon as PhShieldCheck,
  ShieldIcon as PhShield,
  ShoppingBagIcon as PhShoppingBag,
  SignOutIcon as PhSignOut,
  SparkleIcon as PhSparkle,
  SpeakerHighIcon as PhSpeakerHigh,
  SpeakerSlashIcon as PhSpeakerSlash,
  SquareIcon as PhSquare,
  StackIcon as PhStack,
  SwordIcon as PhSword,
  TerminalWindowIcon as PhTerminalWindow,
  TextTIcon as PhTextT,
  TrashIcon as PhTrash,
  UploadSimpleIcon as PhUploadSimple,
  UserIcon as PhUser,
  UsersIcon as PhUsers,
  VideoCameraIcon as PhVideoCamera,
  WarningIcon as PhWarning,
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

export const AlertTriangle = icon(PhWarning);
export const ArrowLeft = icon(PhArrowLeft, 'bold');
export const BookOpen = icon(PhBookOpen);
export const Box = icon(PhCube);
export const Check = icon(PhCheck, 'bold');
export const CheckCircle2 = icon(PhCheckCircle);
export const ChevronDown = icon(PhCaretDown, 'bold');
export const ChevronUp = icon(PhCaretUp, 'bold');
export const Code = icon(PhCode, 'bold');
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
export const Flame = icon(PhFlame);
export const Folder = icon(PhFolder);
export const FolderDown = icon(PhFolderSimplePlus);
export const FolderOpen = icon(PhFolderOpen);
export const Gamepad2 = icon(PhGameController);
export const Globe = icon(PhGlobe);
export const GripVertical = icon(PhDotsSixVertical, 'bold');
export const Image = icon(PhImage);
export const Info = icon(PhInfo);
export const Layers = icon(PhStack);
export const Link = icon(PhLinkSimple, 'bold');
export const Loader2 = icon(PhCircleNotch, 'bold');
export const Lock = icon(PhLock);
export const LogOut = icon(PhSignOut);
export const MessageSquare = icon(PhChatCircleDots);
export const Minus = icon(PhMinus, 'bold');
export const Move = icon(PhArrowsOutCardinal, 'bold');
export const Pencil = icon(PhPencilSimple);
export const Pipette = icon(PhEyedropper);
export const Play = icon(PhPlay);
export const Plus = icon(PhPlus, 'bold');
export const Puzzle = icon(PhPuzzlePiece);
export const RefreshCw = icon(PhArrowsClockwise, 'bold');
export const RotateCcw = icon(PhArrowCounterClockwise, 'bold');
export const Search = icon(PhMagnifyingGlass);
export const Send = icon(PhPaperPlaneTilt);
export const Settings = icon(PhGearSix);
export const Shield = icon(PhShield);
export const ShieldCheck = icon(PhShieldCheck);
export const ShoppingBag = icon(PhShoppingBag);
export const Sparkles = icon(PhSparkle);
export const Square = icon(PhSquare);
export const Sword = icon(PhSword);
export const Terminal = icon(PhTerminalWindow);
export const Trash2 = icon(PhTrash);
export const Type = icon(PhTextT, 'bold');
export const Upload = icon(PhUploadSimple);
export const User = icon(PhUser);
export const Users = icon(PhUsers);
export const Video = icon(PhVideoCamera);
export const Volume2 = icon(PhSpeakerHigh);
export const VolumeX = icon(PhSpeakerSlash);
export const WifiOff = icon(PhWifiSlash);
export const X = icon(PhX, 'bold');
export const Zap = icon(PhLightning);
