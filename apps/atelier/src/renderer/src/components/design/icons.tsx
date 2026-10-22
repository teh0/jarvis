import type { ComponentProps, ComponentType } from 'react'
import {
  Add as CAdd,
  Application as CApplication,
  ArrowDownRight as CArrowDownRight,
  ArrowLeft as CArrowLeft,
  ArrowRight as CArrowRight,
  ArrowUp as CArrowUp,
  ArrowDown as CArrowDown,
  ArrowsHorizontal as CArrowsHorizontal,
  Attachment as CAttachment,
  Bookmark as CBookmark,
  Bot as CBot,
  Box as CBox,
  Branch as CBranch,
  Camera as CCamera,
  Chat as CChat,
  Checkbox as CCheckbox,
  Checkmark as CCheckmark,
  CheckmarkOutline as CCheckmarkOutline,
  ChevronDown as CChevronDown,
  ChevronSort as CChevronSort,
  ChevronRight as CChevronRight,
  ChevronUp as CChevronUp,
  Chip as CChip,
  CircleOutline as CCircleOutline,
  CircleSolid as CCircleSolid,
  Close as CClose,
  ColorPalette as CColorPalette,
  Column as CColumn,
  Commit as CCommit,
  Compare as CCompare,
  Copy as CCopy,
  Dashboard as CDashboard,
  DataBase as CDataBase,
  Debug as CDebug,
  Document as CDocument,
  Draggable as CDraggable,
  Earth as CEarth,
  Edit as CEdit,
  Error as CError,
  Filter as CFilter,
  FitToScreen as CFitToScreen,
  Flash as CFlash,
  Flow as CFlow,
  Folder as CFolder,
  FolderAdd as CFolderAdd,
  FolderOpen as CFolderOpen,
  FolderTree as CFolderTree,
  Forum as CForum,
  GitRepo as CGitRepo,
  Home as CHome,
  Image as CImage,
  Industry as CIndustry,
  ImageCopy as CImageCopy,
  InProgress as CInProgress,
  Information as CInformation,
  Json as CJson,
  Launch as CLaunch,
  Link as CLink,
  ListChecked as CListChecked,
  MachineLearningModel as CMachineLearningModel,
  Maximize as CMaximize,
  Merge as CMerge,
  Mobile as CMobile,
  Moon as CMoon,
  Music as CMusic,
  NewTab as CNewTab,
  OpenPanelBottom as COpenPanelBottom,
  OpenPanelLeft as COpenPanelLeft,
  OpenPanelRight as COpenPanelRight,
  OverflowMenuHorizontal as COverflowMenuHorizontal,
  PageFirst as CPageFirst,
  PageLast as CPageLast,
  Password as CPassword,
  Paste as CPaste,
  Pause as CPause,
  Pen as CPen,
  Play as CPlay,
  PlayOutline as CPlayOutline,
  PullRequest as CPullRequest,
  Renew as CRenew,
  Reply as CReply,
  Report as CReport,
  Reset as CReset,
  Rocket as CRocket,
  Row as CRow,
  Scales as CScales,
  Screen as CScreen,
  Search as CSearch,
  Send as CSend,
  ServerProxy as CServerProxy,
  Settings as CSettings,
  SkipBack as CSkipBack,
  SkipForward as CSkipForward,
  SplitScreen as CSplitScreen,
  StopFilledAlt as CStopFilledAlt,
  StopOutline as CStopOutline,
  Subtract as CSubtract,
  Sun as CSun,
  Tag as CTag,
  TaskComplete as CTaskComplete,
  TaskRemove as CTaskRemove,
  TaskView as CTaskView,
  Terminal as CTerminal,
  Time as CTime,
  Tools as CTools,
  TrashCan as CTrashCan,
  Undo as CUndo,
  View as CView,
  ViewOff as CViewOff,
  Wallet as CWallet,
  Warning as CWarning,
  WarningAlt as CWarningAlt,
  Grid as CGrid,
} from '@carbon/icons-react'

/**
 * Jarvis's icons: IBM's Carbon (Theo, 2026-10-16) — straight, technical shapes, of a piece with the
 * cells — in place of Lucide, under the names the screens already used. A screen imports from here,
 * never from a library: changing the set is this one file. Sized by their class (size-3.5…), like
 * before; 24 px without one, as Lucide; a stroke width asked for is ignored (Carbon draws in fills).
 */
type IconProps = Omit<ComponentProps<'svg'>, 'ref'> & { size?: number | string; strokeWidth?: number | string; absoluteStrokeWidth?: boolean }
export type LucideIcon = ComponentType<IconProps>

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const icon = (C: ComponentType<any>): LucideIcon => {
  const Icon = ({ size = 24, ...props }: IconProps): React.JSX.Element => {
    const rest: Record<string, unknown> = { ...props }
    delete rest.strokeWidth
    delete rest.absoluteStrokeWidth
    return <C size={size} {...rest} />
  }
  return Icon
}

export const AlertTriangle = icon(CWarning)
export const AppWindow = icon(CApplication)
export const ArrowLeft = icon(CArrowLeft)
export const ArrowLeftRight = icon(CArrowsHorizontal)
export const ArrowLeftToLine = icon(CPageFirst)
export const ArrowRight = icon(CArrowRight)
export const ArrowRightToLine = icon(CPageLast)
export const ArrowUp = icon(CArrowUp)
export const ArrowDown = icon(CArrowDown)
export const BookmarkCheck = icon(CBookmark)
export const Bot = icon(CBot)
export const Box = icon(CBox)
export const Brain = icon(CMachineLearningModel)
export const Bug = icon(CDebug)
export const Camera = icon(CCamera)
export const Check = icon(CCheckmark)
export const CheckIcon = icon(CCheckmark)
export const ChevronDown = icon(CChevronDown)
export const ChevronsUpDown = icon(CChevronSort)
export const ChevronDownIcon = icon(CChevronDown)
export const ChevronRight = icon(CChevronRight)
export const ChevronRightIcon = icon(CChevronRight)
export const ChevronUpIcon = icon(CChevronUp)
export const Circle = icon(CCircleOutline)
export const CircleCheckIcon = icon(CCheckmarkOutline)
export const CircleIcon = icon(CCircleSolid)
export const CirclePlay = icon(CPlayOutline)
export const CircleStop = icon(CStopOutline)
export const Clipboard = icon(CPaste)
export const ClipboardCheck = icon(CTaskComplete)
export const Clock = icon(CTime)
export const Columns2 = icon(CSplitScreen)
export const Columns3 = icon(CColumn)
export const Copy = icon(CCopy)
export const CornerDownRight = icon(CArrowDownRight)
export const Cpu = icon(CChip)
export const Database = icon(CDataBase)
export const Ellipsis = icon(COverflowMenuHorizontal)
export const ExternalLink = icon(CLaunch)
export const Eye = icon(CView)
export const EyeOff = icon(CViewOff)
export const Factory = icon(CIndustry)
export const FileJson = icon(CJson)
export const FileText = icon(CDocument)
export const Folder = icon(CFolder)
export const FolderGit2 = icon(CGitRepo)
export const FolderOpen = icon(CFolderOpen)
export const FolderPlus = icon(CFolderAdd)
export const FolderTree = icon(CFolderTree)
export const Frame = icon(CFitToScreen)
export const GitBranch = icon(CBranch)
export const GitCommitHorizontal = icon(CCommit)
export const GitCompare = icon(CCompare)
export const GitCompareArrows = icon(CCompare)
export const GitMerge = icon(CMerge)
export const GitPullRequest = icon(CPullRequest)
export const Globe = icon(CEarth)
export const GripVerticalIcon = icon(CDraggable)
export const House = icon(CHome)
export const ImageIcon = icon(CImage)
export const ImagePlus = icon(CImageCopy)
export const InfoIcon = icon(CInformation)
export const KeyRound = icon(CPassword)
export const LayoutDashboard = icon(CDashboard)
export const Link2 = icon(CLink)
export const LayoutGrid = icon(CGrid)
export const ListChecks = icon(CListChecked)
export const ListFilter = icon(CFilter)
export const ListTodo = icon(CTaskView)
export const ListX = icon(CTaskRemove)
export const Loader2 = icon(CInProgress)
export const Loader2Icon = icon(CInProgress)
export const Maximize2 = icon(CMaximize)
export const MessageSquare = icon(CChat)
export const MessageSquareReply = icon(CReply)
export const MessagesSquare = icon(CForum)
export const Minus = icon(CSubtract)
export const Monitor = icon(CScreen)
export const Moon = icon(CMoon)
export const MoreHorizontal = icon(COverflowMenuHorizontal)
export const MoveLeft = icon(CArrowLeft)
export const Music = icon(CMusic)
export const OctagonXIcon = icon(CError)
/** Opens a tab beside the page (the discussion's side panel), as ChatGPT. */
export const NewTab = icon(CNewTab)
export const Palette = icon(CColorPalette)
export const PanelBottom = icon(COpenPanelBottom)
export const PanelLeft = icon(COpenPanelLeft)
export const PanelLeftIcon = icon(COpenPanelLeft)
export const PanelRight = icon(COpenPanelRight)
export const Paperclip = icon(CAttachment)
export const Pause = icon(CPause)
export const PenLine = icon(CPen)
export const Pencil = icon(CEdit)
export const Play = icon(CPlay)
export const Plus = icon(CAdd)
export const Rocket = icon(CRocket)
export const RotateCcw = icon(CReset)
export const RotateCw = icon(CRenew)
export const Route = icon(CFlow)
export const Rows3 = icon(CRow)
export const Scale = icon(CScales)
export const ScrollText = icon(CReport)
export const Search = icon(CSearch)
export const SearchIcon = icon(CSearch)
export const Send = icon(CSend)
export const Server = icon(CServerProxy)
export const Settings = icon(CSettings)
export const SkipBack = icon(CSkipBack)
export const SkipForward = icon(CSkipForward)
export const Smartphone = icon(CMobile)
export const Square = icon(CCheckbox)
export const SquareArrowOutUpRight = icon(CLaunch)
/** Stop a run: a full square, not the empty one Carbon calls a checkbox. */
export const Stop = icon(CStopFilledAlt)
export const SquareTerminal = icon(CTerminal)
export const Sun = icon(CSun)
export const Tag = icon(CTag)
export const Terminal = icon(CTerminal)
export const Trash2 = icon(CTrashCan)
export const TriangleAlert = icon(CWarningAlt)
export const TriangleAlertIcon = icon(CWarningAlt)
export const Undo2 = icon(CUndo)
export const Wallet = icon(CWallet)
export const Wrench = icon(CTools)
export const X = icon(CClose)
export const XIcon = icon(CClose)
export const Zap = icon(CFlash)
