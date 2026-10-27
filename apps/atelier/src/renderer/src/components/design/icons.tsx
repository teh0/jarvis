import type { ComponentProps, ComponentType } from 'react'
import {
  Activity as CActivity,
  Add as CAdd,
  ArrowLeft as CArrowLeft,
  ArrowRight as CArrowRight,
  ArrowUp as CArrowUp,
  ArrowDown as CArrowDown,
  Attachment as CAttachment,
  Book as CBook,
  Bot as CBot,
  Box as CBox,
  Branch as CBranch,
  Chat as CChat,
  Checkmark as CCheckmark,
  CheckmarkOutline as CCheckmarkOutline,
  ChevronDown as CChevronDown,
  ChevronRight as CChevronRight,
  ChevronUp as CChevronUp,
  CircleOutline as CCircleOutline,
  CircleSolid as CCircleSolid,
  Close as CClose,
  Code as CCode,
  ColorPalette as CColorPalette,
  Copy as CCopy,
  Dashboard as CDashboard,
  DataBase as CDataBase,
  Debug as CDebug,
  Document as CDocument,
  Draggable as CDraggable,
  Earth as CEarth,
  Edit as CEdit,
  Error as CError,
  Flash as CFlash,
  Folder as CFolder,
  FolderOpen as CFolderOpen,
  Grid as CGrid,
  Help as CHelp,
  Idea as CIdea,
  Image as CImage,
  InProgress as CInProgress,
  Information as CInformation,
  Json as CJson,
  Keyboard as CKeyboard,
  Launch as CLaunch,
  Layers as CLayers,
  ListChecked as CListChecked,
  LogoFigma as CLogoFigma,
  LogoGithub as CLogoGithub,
  MachineLearningModel as CMachineLearningModel,
  Maximize as CMaximize,
  Mobile as CMobile,
  Moon as CMoon,
  Notebook as CNotebook,
  Notification as CNotification,
  NotificationOff as CNotificationOff,
  OverflowMenuHorizontal as COverflowMenuHorizontal,
  Password as CPassword,
  Paste as CPaste,
  Pause as CPause,
  Pen as CPen,
  Plug as CPlug,
  Play as CPlay,
  PullRequest as CPullRequest,
  Renew as CRenew,
  Reset as CReset,
  Return as CReturn,
  Rocket as CRocket,
  Scales as CScales,
  Screen as CScreen,
  Search as CSearch,
  ServerProxy as CServerProxy,
  Settings as CSettings,
  SkipForward as CSkipForward,
  Stop as CStop,
  Subtract as CSubtract,
  Sun as CSun,
  Tag as CTag,
  Task as CTask,
  TaskComplete as CTaskComplete,
  Time as CTime,
  TrashCan as CTrashCan,
  UserAvatar as CUserAvatar,
  UserMultiple as CUserMultiple,
  WarningAlt as CWarningAlt,
  Catalog as CCatalog,
  ChartBar as CChartBar,
  CheckmarkFilled as CCheckmarkFilled,
  Link as CLink,
  Locked as CLocked,
  Login as CLogin,
  Logout as CLogout,
  Meter as CMeter,
  Recycle as CRecycle,
  SendAlt as CSendAlt,
  Terminal as CTerminal,
  Tree as CTree,
  Download as CDownload,
  Reply as CReply,
  Quotes as CQuotes,
  Commit as CCommit,
  Ticket as CTicket,
} from '@carbon/icons-react'

/**
 * Jarvis's icons: IBM's Carbon (Theo, 2026-10-16; 2026-10-26: « ça manque d'icônes pour illustrer les onglets »,
 * so a tab and a column entry carry one too, 14 and 16 px, in their own ink) — straight, technical shapes, of a piece with the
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

export const Activity = icon(CActivity)
export const Reply = icon(CReply)
export const Quotes = icon(CQuotes)
export const Commit = icon(CCommit)
export const Ticket = icon(CTicket)
export const Book = icon(CBook)
export const Bot = icon(CBot)
export const Code = icon(CCode)
export const Idea = icon(CIdea)
export const ListChecked = icon(CListChecked)
export const LogoFigma = icon(CLogoFigma)
export const LogoGithub = icon(CLogoGithub)
export const Notebook = icon(CNotebook)
export const Chat = icon(CChat)
export const Plug = icon(CPlug)
export const Rocket = icon(CRocket)
export const Task = icon(CTask)
export const UserAvatar = icon(CUserAvatar)
export const UserMultiple = icon(CUserMultiple)
export const ArrowLeft = icon(CArrowLeft)
export const ArrowRight = icon(CArrowRight)
export const ArrowUp = icon(CArrowUp)
export const ArrowDown = icon(CArrowDown)
export const Attachment = icon(CAttachment)
export const Box = icon(CBox)
export const Brain = icon(CMachineLearningModel)
export const Bug = icon(CDebug)
export const Check = icon(CCheckmark)
export const Download = icon(CDownload)
export const CheckIcon = icon(CCheckmark)
export const ChevronDown = icon(CChevronDown)
export const ChevronDownIcon = icon(CChevronDown)
export const ChevronRight = icon(CChevronRight)
export const ChevronRightIcon = icon(CChevronRight)
export const ChevronUpIcon = icon(CChevronUp)
export const Circle = icon(CCircleOutline)
export const CircleCheckIcon = icon(CCheckmarkOutline)
export const CircleIcon = icon(CCircleSolid)
export const Clipboard = icon(CPaste)
export const ClipboardCheck = icon(CTaskComplete)
export const Clock = icon(CTime)
export const Copy = icon(CCopy)
export const Database = icon(CDataBase)
export const ExternalLink = icon(CLaunch)
export const FileJson = icon(CJson)
export const FileText = icon(CDocument)
export const Folder = icon(CFolder)
export const FolderOpen = icon(CFolderOpen)
export const GitBranch = icon(CBranch)
export const GitPullRequest = icon(CPullRequest)
export const Globe = icon(CEarth)
export const GripVerticalIcon = icon(CDraggable)
export const ImageIcon = icon(CImage)
export const InfoIcon = icon(CInformation)
export const KeyRound = icon(CPassword)
export const LayoutDashboard = icon(CDashboard)
export const Loader2 = icon(CInProgress)
export const Loader2Icon = icon(CInProgress)
export const Maximize2 = icon(CMaximize)
export const Minus = icon(CSubtract)
export const Moon = icon(CMoon)
export const Notification = icon(CNotification)
export const NotificationOff = icon(CNotificationOff)
export const MoreHorizontal = icon(COverflowMenuHorizontal)
export const OctagonXIcon = icon(CError)
export const Palette = icon(CColorPalette)
export const Pause = icon(CPause)
export const PenLine = icon(CPen)
export const Pencil = icon(CEdit)
export const Play = icon(CPlay)
export const Plus = icon(CAdd)
export const RotateCcw = icon(CReset)
export const RotateCw = icon(CRenew)
export const Scale = icon(CScales)
export const Search = icon(CSearch)
export const SearchIcon = icon(CSearch)
export const Server = icon(CServerProxy)
export const Settings = icon(CSettings)
export const SkipForward = icon(CSkipForward)
export const Stop = icon(CStop)
export const Smartphone = icon(CMobile)
export const SquareArrowOutUpRight = icon(CLaunch)
export const Sun = icon(CSun)
export const Tag = icon(CTag)
export const Trash2 = icon(CTrashCan)
export const TriangleAlert = icon(CWarningAlt)
export const TriangleAlertIcon = icon(CWarningAlt)
export const X = icon(CClose)
export const Zap = icon(CFlash)
export const Grid = icon(CGrid)
export const Help = icon(CHelp)
export const Keyboard = icon(CKeyboard)
export const Layers = icon(CLayers)
export const Return = icon(CReturn)
export const Screen = icon(CScreen)
// 2026-10-26, the pass on the windows (langage.md, « Les icônes »): a pane's head, a row's kind, a button's verb.
export const Catalog = icon(CCatalog)
export const ChartBar = icon(CChartBar)
export const CheckFilled = icon(CCheckmarkFilled)
export const Link = icon(CLink)
export const Locked = icon(CLocked)
export const Login = icon(CLogin)
export const Logout = icon(CLogout)
export const Meter = icon(CMeter)
export const Recycle = icon(CRecycle)
export const Send = icon(CSendAlt)
export const Terminal = icon(CTerminal)
export const Tree = icon(CTree)
