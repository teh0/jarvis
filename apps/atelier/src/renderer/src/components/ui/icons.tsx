import type { ComponentProps, ComponentType } from 'react'
import {
  Activity as CActivity,
  Add as CAdd,
  ArrowLeft as CArrowLeft,
  ArrowsHorizontal as CArrowsHorizontal,
  ArrowRight as CArrowRight,
  ArrowUpRight as CArrowUpRight,
  ArrowUp as CArrowUp,
  ArrowDown as CArrowDown,
  Attachment as CAttachment,
  Pin as CPin,
  Book as CBook,
  Bookmark as CBookmark,
  BookmarkFilled as CBookmarkFilled,
  Bot as CBot,
  Box as CBox,
  Branch as CBranch,
  Chat as CChat,
  Home as CHome,
  Checkmark as CCheckmark,
  CheckmarkOutline as CCheckmarkOutline,
  ChevronDown as CChevronDown,
  ChevronLeft as CChevronLeft,
  ChevronRight as CChevronRight,
  ChevronUp as CChevronUp,
  CircleOutline as CCircleOutline,
  CircleSolid as CCircleSolid,
  Close as CClose,
  Code as CCode,
  ColorPalette as CColorPalette,
  Copy as CCopy,
  Dashboard as CDashboard,
  Document as CDocument,
  DoubleChevronLeft as CDoubleChevronLeft,
  DoubleChevronRight as CDoubleChevronRight,
  Draw as CDraw,
  Earth as CEarth,
  Edit as CEdit,
  Error as CError,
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
  Laptop as CLaptop,
  Layers as CLayers,
  ListChecked as CListChecked,
  LogoFigma as CLogoFigma,
  LogoGithub as CLogoGithub,
  MachineLearningModel as CMachineLearningModel,
  Maximize as CMaximize,
  Minimize as CMinimize,
  Mobile as CMobile, MobileSession as CMobileSession,
  Moon as CMoon,
  Notebook as CNotebook,
  Notification as CNotification,
  NotificationOff as CNotificationOff,
  OverflowMenuHorizontal as COverflowMenuHorizontal,
  Password as CPassword,
  Paste as CPaste,
  Plug as CPlug,
  Play as CPlay,
  Popup as CPopup,
  PullRequest as CPullRequest,
  Renew as CRenew,
  Return as CReturn,
  Rocket as CRocket,
  Screen as CScreen,
  Search as CSearch,
  ServerProxy as CServerProxy,
  Settings as CSettings,
  SplitScreen as CSplitScreen,
  Stop as CStop,
  Subtract as CSubtract,
  Sun as CSun,
  Tag as CTag,
  Task as CTask,
  TaskComplete as CTaskComplete,
  TrashCan as CTrashCan,
  User as CUser,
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
  Terminal as CTerminal,
  Tree as CTree,
  Download as CDownload,
  Reply as CReply,
  Quotes as CQuotes,
  Commit as CCommit,
  Ticket as CTicket,
  ZoomFit as CZoomFit,
  ZoomIn as CZoomIn,
  ZoomOut as CZoomOut,
  CloudUpload as CCloudUpload,
  Folders as CFolders,
  View as CView, ViewOff as CViewOff,
} from '@carbon/icons-react'
import type { Icon as PhosphorIcon } from '@phosphor-icons/react/dist/lib/types'
import { TicketIcon as PTicket } from '@phosphor-icons/react/dist/csr/Ticket'
import { PulseIcon as PPulse } from '@phosphor-icons/react/dist/csr/Pulse'
import { RocketLaunchIcon as PRocketLaunch } from '@phosphor-icons/react/dist/csr/RocketLaunch'
import { NotebookIcon as PNotebook } from '@phosphor-icons/react/dist/csr/Notebook'
import { ImagesIcon as PImages } from '@phosphor-icons/react/dist/csr/Images'
import { InfoIcon as PInfo } from '@phosphor-icons/react/dist/csr/Info'
import { CircleDashedIcon as PCircleDashed } from '@phosphor-icons/react/dist/csr/CircleDashed'
import { PlayCircleIcon as PPlayCircle } from '@phosphor-icons/react/dist/csr/PlayCircle'
import { CheckCircleIcon as PCheckCircle } from '@phosphor-icons/react/dist/csr/CheckCircle'
import { XCircleIcon as PXCircle } from '@phosphor-icons/react/dist/csr/XCircle'
import { GavelIcon as PGavel } from '@phosphor-icons/react/dist/csr/Gavel'
import { LightbulbIcon as PLightbulb } from '@phosphor-icons/react/dist/csr/Lightbulb'
import { ArrowBendDownRightIcon as PArrowBendDownRight } from '@phosphor-icons/react/dist/csr/ArrowBendDownRight'
import { FlagIcon as PFlag } from '@phosphor-icons/react/dist/csr/Flag'
import { BellIcon as PBell } from '@phosphor-icons/react/dist/csr/Bell'
import { TrophyIcon as PTrophy } from '@phosphor-icons/react/dist/csr/Trophy'
import { GitCommitIcon as PGitCommit } from '@phosphor-icons/react/dist/csr/GitCommit'
import { GitPullRequestIcon as PGitPullRequest } from '@phosphor-icons/react/dist/csr/GitPullRequest'
import { GitMergeIcon as PGitMerge } from '@phosphor-icons/react/dist/csr/GitMerge'
import { CheckIcon as PCheck } from '@phosphor-icons/react/dist/csr/Check'
import { FilePlusIcon as PFilePlus } from '@phosphor-icons/react/dist/csr/FilePlus'
import { SkipForwardIcon as PSkipForward } from '@phosphor-icons/react/dist/csr/SkipForward'
import { PlayIcon as PPlay } from '@phosphor-icons/react/dist/csr/Play'
import { PauseIcon as PPause } from '@phosphor-icons/react/dist/csr/Pause'
import { MusicNotesIcon as PMusicNotes } from '@phosphor-icons/react/dist/csr/MusicNotes'
import { PackageIcon as PPackage } from '@phosphor-icons/react/dist/csr/Package'
import { FolderIcon as PFolder } from '@phosphor-icons/react/dist/csr/Folder'
import { AirplaneIcon as GAirplane } from '@phosphor-icons/react/dist/csr/Airplane'
import { BalloonIcon as GBalloon } from '@phosphor-icons/react/dist/csr/Balloon'
import { BankIcon as GBank } from '@phosphor-icons/react/dist/csr/Bank'
import { BasketballIcon as GBasketball } from '@phosphor-icons/react/dist/csr/Basketball'
import { BookBookmarkIcon as GBookBookmark } from '@phosphor-icons/react/dist/csr/BookBookmark'
import { BookOpenIcon as GBookOpen } from '@phosphor-icons/react/dist/csr/BookOpen'
import { BooksIcon as GBooks } from '@phosphor-icons/react/dist/csr/Books'
import { BriefcaseIcon as GBriefcase } from '@phosphor-icons/react/dist/csr/Briefcase'
import { CameraIcon as GCamera } from '@phosphor-icons/react/dist/csr/Camera'
import { ChatsCircleIcon as GChatsCircle } from '@phosphor-icons/react/dist/csr/ChatsCircle'
import { CheckSquareIcon as GCheckSquare } from '@phosphor-icons/react/dist/csr/CheckSquare'
import { CloudSunIcon as GCloudSun } from '@phosphor-icons/react/dist/csr/CloudSun'
import { CodeIcon as GCode } from '@phosphor-icons/react/dist/csr/Code'
import { CompassIcon as GCompass } from '@phosphor-icons/react/dist/csr/Compass'
import { CouchIcon as GCouch } from '@phosphor-icons/react/dist/csr/Couch'
import { FilmSlateIcon as GFilmSlate } from '@phosphor-icons/react/dist/csr/FilmSlate'
import { FirstAidIcon as GFirstAid } from '@phosphor-icons/react/dist/csr/FirstAid'
import { ForkKnifeIcon as GForkKnife } from '@phosphor-icons/react/dist/csr/ForkKnife'
import { GameControllerIcon as GGameController } from '@phosphor-icons/react/dist/csr/GameController'
import { GraduationCapIcon as GGraduationCap } from '@phosphor-icons/react/dist/csr/GraduationCap'
import { HeartbeatIcon as GHeartbeat } from '@phosphor-icons/react/dist/csr/Heartbeat'
import { MusicNotesIcon as GMusicNotes } from '@phosphor-icons/react/dist/csr/MusicNotes'
import { NewspaperIcon as GNewspaper } from '@phosphor-icons/react/dist/csr/Newspaper'
import { PaintBrushIcon as GPaintBrush } from '@phosphor-icons/react/dist/csr/PaintBrush'
import { ShoppingBagIcon as GShoppingBag } from '@phosphor-icons/react/dist/csr/ShoppingBag'
import { SquaresFourIcon as GSquaresFour } from '@phosphor-icons/react/dist/csr/SquaresFour'
import { StickerIcon as GSticker } from '@phosphor-icons/react/dist/csr/Sticker'
import { WrenchIcon as GWrench } from '@phosphor-icons/react/dist/csr/Wrench'

/**
 * Jarvis's icons: IBM's Carbon (Theo, 2026-10-16; 2026-10-26: the tabs lacked icons to illustrate them,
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
    const { strokeWidth: _w, absoluteStrokeWidth: _a, ...rest } = props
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
export const Bookmark = icon(CBookmark)
export const BookmarkFilled = icon(CBookmarkFilled)
export const Bot = icon(CBot)
export const Code = icon(CCode)
export const Idea = icon(CIdea)
export const ListChecked = icon(CListChecked)
export const LogoFigma = icon(CLogoFigma)
export const LogoGithub = icon(CLogoGithub)
export const Laptop = icon(CLaptop)
export const Notebook = icon(CNotebook)
export const Chat = icon(CChat)
/** A tab pinned to the bar's head (shell/taskbar.tsx). */
export const Pin = icon(CPin)
export const Home = icon(CHome)
export const Plug = icon(CPlug)
export const Rocket = icon(CRocket)
export const Task = icon(CTask)
/** A step a person does (`by: human`), on the step timeline. */
export const Person = icon(CUser)
export const UserAvatar = icon(CUserAvatar)
export const UserMultiple = icon(CUserMultiple)
export const ArrowLeft = icon(CArrowLeft)
export const ArrowRight = icon(CArrowRight)
export const ArrowUpRight = icon(CArrowUpRight)
export const ArrowUp = icon(CArrowUp)
export const ArrowDown = icon(CArrowDown)
export const Attachment = icon(CAttachment)
export const Box = icon(CBox)
export const Brain = icon(CMachineLearningModel)
export const Check = icon(CCheckmark)
export const Download = icon(CDownload)
export const CheckIcon = icon(CCheckmark)
export const ChevronDown = icon(CChevronDown)
export const ChevronDownIcon = icon(CChevronDown)
export const ChevronLeft = icon(CChevronLeft)
export const ChevronsLeft = icon(CDoubleChevronLeft)
export const ChevronsRight = icon(CDoubleChevronRight)
export const ChevronRight = icon(CChevronRight)
export const ChevronRightIcon = icon(CChevronRight)
export const ChevronUpIcon = icon(CChevronUp)
export const Circle = icon(CCircleOutline)
export const CircleCheckIcon = icon(CCheckmarkOutline)
export const CircleIcon = icon(CCircleSolid)
export const Clipboard = icon(CPaste)
export const ClipboardCheck = icon(CTaskComplete)
export const Copy = icon(CCopy)
export const ExternalLink = icon(CLaunch)
export const FileJson = icon(CJson)
export const FileText = icon(CDocument)
export const Folder = icon(CFolder)
export const FolderOpen = icon(CFolderOpen)
export const GitBranch = icon(CBranch)
export const GitPullRequest = icon(CPullRequest)
export const Globe = icon(CEarth)
export const ImageIcon = icon(CImage)
export const InfoIcon = icon(CInformation)
export const KeyRound = icon(CPassword)
export const [Eye, EyeOff] = [icon(CView), icon(CViewOff)]
export const LayoutDashboard = icon(CDashboard)
export const Loader2 = icon(CInProgress)
export const Loader2Icon = icon(CInProgress)
export const Maximize2 = icon(CMaximize)
export const Minimize2 = icon(CMinimize)
/** A panel taken out into a window of its own. */
export const PopOut = icon(CPopup)
/** A view open beside the main one (the sidebar's mark, a pane's head). */
export const SplitScreen = icon(CSplitScreen)
/** Two views trading places. */
export const Swap = icon(CArrowsHorizontal)
/** A project's Design page (its canvas). */
export const Draw = icon(CDraw)
export const Minus = icon(CSubtract)
export const Moon = icon(CMoon)
export const Notification = icon(CNotification)
export const NotificationOff = icon(CNotificationOff)
export const MoreHorizontal = icon(COverflowMenuHorizontal)
export const OctagonXIcon = icon(CError)
export const Palette = icon(CColorPalette)
export const Pencil = icon(CEdit)
export const Play = icon(CPlay)
export const Plus = icon(CAdd)
export const RotateCw = icon(CRenew)
export const Search = icon(CSearch)
export const SearchIcon = icon(CSearch)
export const Server = icon(CServerProxy)
export const Settings = icon(CSettings)
export const Stop = icon(CStop)
export const Smartphone = icon(CMobile)
export const MobileSession = icon(CMobileSession)
export const SquareArrowOutUpRight = icon(CLaunch)
export const Sun = icon(CSun)
export const Tag = icon(CTag)
export const Trash2 = icon(CTrashCan)
export const TriangleAlert = icon(CWarningAlt)
export const TriangleAlertIcon = icon(CWarningAlt)
export const X = icon(CClose)
export const ZoomFit = icon(CZoomFit)
export const ZoomIn = icon(CZoomIn)
export const ZoomOut = icon(CZoomOut)
export const Grid = icon(CGrid)
export const Help = icon(CHelp)
export const Keyboard = icon(CKeyboard)
export const Layers = icon(CLayers)
export const Return = icon(CReturn)
export const Screen = icon(CScreen)
// 2026-10-26, the pass on the windows (langage.md, 'Icons'): a pane's head, a row's kind, a button's verb.
export const Catalog = icon(CCatalog)
export const ChartBar = icon(CChartBar)
export const CheckFilled = icon(CCheckmarkFilled)
export const Link = icon(CLink)
export const Locked = icon(CLocked)
export const Login = icon(CLogin)
export const Logout = icon(CLogout)
export const Meter = icon(CMeter)
export const Recycle = icon(CRecycle)
export const Terminal = icon(CTerminal)
export const Tree = icon(CTree)
/** a branch with no remote yet: to publish, as VS Code says it */
export const CloudUpload = icon(CCloudUpload)
/** a repo's worktrees */
export const Folders = icon(CFolders)

/**
 * The filled glyphs (Phosphor's fill weight; Theo, 2026-10-27, after Discord's channel head: chunky, rounded, filled —
 * Carbon's line icons there read as clip art): a channel head's views and a ticket list's groups. Same sizing as above.
 */
const filled = (P: PhosphorIcon, weight: 'fill' | 'bold' = 'fill'): LucideIcon => {
  const Icon = ({ size = 24, ...props }: IconProps): React.JSX.Element => {
    const rest: Record<string, unknown> = { ...props }
    delete rest.strokeWidth
    delete rest.absoluteStrokeWidth
    return <P weight={weight} size={size} {...rest} />
  }
  return Icon
}
export const TicketFill = filled(PTicket)
export const FilePlusFill = filled(PFilePlus)
// The rail's mini player (2026-10-28): its keys and the note of a track without a cover.
export const SkipForwardFill = filled(PSkipForward)
export const PlayFill = filled(PPlay)
export const PauseFill = filled(PPause)
export const MusicNotesFill = filled(PMusicNotes)
export const PulseFill = filled(PPulse)
export const RocketLaunchFill = filled(PRocketLaunch)
export const NotebookFill = filled(PNotebook)
export const ImagesFill = filled(PImages)
export const FolderFill = filled(PFolder)
export const InfoFill = filled(PInfo)
// Filled, its dashes merge into a cog at 16 px: drawn bold instead.
export const CircleDashedFill = filled(PCircleDashed, 'bold')
export const PlayCircleFill = filled(PPlayCircle)
export const CheckCircleFill = filled(PCheckCircle)
export const PackageFill = filled(PPackage)
export const XCircleFill = filled(PXCircle)
export const GavelFill = filled(PGavel)
export const LightbulbFill = filled(PLightbulb)
export const ArrowBendDownRightFill = filled(PArrowBendDownRight)
export const FlagFill = filled(PFlag)
export const BellFill = filled(PBell)
export const TrophyFill = filled(PTrophy)
export const GitCommitFill = filled(PGitCommit, 'bold')
/** a pull request on its card, open, a draft or closed; merged, its merge */
export const GitPullRequestBold = filled(PGitPullRequest, 'bold')
export const GitMergeBold = filled(PGitMerge, 'bold')
export const CheckBold = filled(PCheck, 'bold')

/** The App Store's categories, by their key (shared/catalogue.ts `genreKey`): the Catalogue's chips and facts. */
const GENRE_ICONS: Record<string, PhosphorIcon> = {
  'books': GBookOpen,
  'business': GBriefcase,
  'developer-tools': GCode,
  'education': GGraduationCap,
  'entertainment': GFilmSlate,
  'finance': GBank,
  'food-and-drink': GForkKnife,
  'games': GGameController,
  'graphics-and-design': GPaintBrush,
  'health-and-fitness': GHeartbeat,
  'kids': GBalloon,
  'lifestyle': GCouch,
  'magazines-and-newspapers': GBookBookmark,
  'medical': GFirstAid,
  'music': GMusicNotes,
  'navigation': GCompass,
  'news': GNewspaper,
  'photo-and-video': GCamera,
  'productivity': GCheckSquare,
  'reference': GBooks,
  'shopping': GShoppingBag,
  'social-networking': GChatsCircle,
  'sports': GBasketball,
  'travel': GAirplane,
  'utilities': GWrench,
  'weather': GCloudSun,
  'stickers': GSticker,
}
const genreIcons = new Map<string, LucideIcon>()
/** A category's icon; one the store adds later, a grid of apps. */
export const genreIcon = (key: string): LucideIcon => {
  if (!genreIcons.has(key)) genreIcons.set(key, filled(GENRE_ICONS[key] ?? GSquaresFour))
  return genreIcons.get(key)!
}

/** A file's and a folder's icon in a tree, coloured by what they are (the Material Icon Theme's, file-icons.tsx). */
export { FileIcon, FolderIcon } from './file-icons'
