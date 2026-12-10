import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { Button, ConfigProvider, Form, Input, Popconfirm, Select, Tabs, message } from 'antd';
import {
    BookmarkSimple as PiBookmarkSimple,
    Briefcase as PiBriefcase,
    Buildings as PiBuildings,
    CalendarBlank as PiCalendarBlank,
    ChartBar as PiChartBar,
    Check as PiCheck,
    ClockCounterClockwise as PiClockCounterClockwise,
    Clock as PiClock,
    Crown as PiCrown,
    CurrencyCircleDollar as PiCurrency,
    EnvelopeSimple as PiEnvelopeSimple,
    Eye as PiEye,
    FileText as PiFileText,
    FloppyDisk as PiFloppyDisk,
    Toolbox as PiToolbox,
    MagnifyingGlass as PiMagnifyingGlass,
    MapPin as PiMapPin,
    PaperPlaneTilt as PiPaperPlaneTilt,
    Trophy as PiTrophy,
    User as PiUser,
    VideoCamera as PiVideoCamera,
    Wallet as PiWallet,
} from '@phosphor-icons/react';
import { BankOutlined, FileTextOutlined } from '@ant-design/icons';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import dayjs from 'dayjs';
import { sfIn } from 'spring-filter-query-builder';
import { AlertFrequency, ICompany, IJob, IJobAlertSend, IMyPlan, IResume, ISubscribers } from '@/types/backend';
import {
    callCreateSubscriber,
    callFetchAlertHistory,
    callFetchAllSkill,
    callFetchFollowedCompanies,
    callFetchJob,
    callFetchMyPlan,
    callFetchResumeByUser,
    callFetchSavedJobs,
    callGetSubscriberSkills,
    callUpdateSubscriber,
    callWithdrawResume,
} from '@/config/api';
import {
    LOCATION_LIST,
    RESUME_STATUS,
    WORK_MODE_LIST,
    errorMessage,
    formatDate,
    formatSalary,
    getCityName,
    isExternalCv,
    jobPath,
    labelOf,
    openJobsFilter,
} from '@/config/utils';
import { useAppSelector } from '@/redux/hooks';
import CompanyCard from './card/company.card';
import CompanyLogo from './card/company-logo';
import { JobRow, MiniJob } from './card/job.card';
import { StatePanel } from './decor';
import { useAuthModal } from './auth';
import CvViewerModal from './cv-viewer';
import MyPlan from './my-plan';
import { useUpgradeModal } from './modal/upgrade.modal';
import styles from '@/styles/client.module.scss';
import t from '@/styles/account.module.scss';

export type AccountTab = 'user-resume' | 'saved-jobs' | 'followed-companies' | 'email-by-skills' | 'my-plan';
type TabKey = 'profile' | AccountTab;
const TAB_KEYS: TabKey[] = ['profile', 'user-resume', 'saved-jobs', 'email-by-skills', 'followed-companies', 'my-plan'];

/** Opens one of the candidate's account tabs on /ho-so (sign-in first when signed out). */
export const useOpenAccount = () => {
    const navigate = useNavigate();
    const isAuthenticated = useAppSelector(state => state.account.isAuthenticated);
    const openAuth = useAuthModal();
    return useCallback(
        (tab: AccountTab = 'user-resume') => {
            if (!isAuthenticated) openAuth('login');
            else navigate(`/ho-so?tab=${tab}`);
        },
        [isAuthenticated, navigate, openAuth],
    );
};

type ResumeRow = IResume & { companyName?: string };

// what every tab can read: the applications (fetched once for the tab count) and the candidate's own skills
const AccountContext = createContext<{
    rows: ResumeRow[] | null;
    remove: (id: string) => void;
    go: (tab: TabKey) => void;
    mySkills: string[];
}>({ rows: null, remove: () => undefined, go: () => undefined, mySkills: [] });

/** Share of a job's skills that are on the candidate's profile; null when either side lists none. */
export const skillMatch = (jobSkills: string[] | undefined, mine: string[]) => {
    if (!jobSkills?.length || !mine.length) return null;
    const have = new Set(mine.map(name => name.trim().toLowerCase()));
    return Math.round((jobSkills.filter(name => have.has(name.trim().toLowerCase())).length * 100) / jobSkills.length);
};

const MatchTag = ({ skills }: { skills?: string[] }) => {
    const { mySkills } = useContext(AccountContext);
    const percent = skillMatch(skills, mySkills);
    if (!percent) return null;
    return (
        <span className={`${t.pill} ${t.pillInfo}`} title="Tỷ lệ kỹ năng của tin tuyển dụng có trong hồ sơ của bạn">
            Khớp {percent}% kỹ năng
        </span>
    );
};

// the step an application is waiting on, on the track: CV sent, employer review, interview, result
const STEP_OF: Record<string, number> = {
    PENDING: 1,
    REVIEWING: 1,
    SHORTLISTED: 1,
    INTERVIEW: 2,
    ACCEPTED: 3,
    REJECTED: 3,
};
const WITHDRAWABLE = ['PENDING', 'REVIEWING', 'SHORTLISTED', 'INTERVIEW'];
const GROUPS = [
    { key: 'reviewing', label: 'Đang duyệt CV', statuses: ['PENDING', 'REVIEWING', 'SHORTLISTED'] },
    { key: 'interview', label: 'Phỏng vấn', statuses: ['INTERVIEW'] },
    { key: 'result', label: 'Có kết quả', statuses: ['ACCEPTED', 'REJECTED'] },
];
const STATUS_NOTE: Record<string, string> = {
    PENDING: 'Nhà tuyển dụng chưa mở CV của bạn.',
    REVIEWING: 'Nhà tuyển dụng đang xem CV của bạn.',
    SHORTLISTED: 'Bạn đã vào danh sách rút gọn.',
    ACCEPTED: 'Chúc mừng, bạn đã được nhận.',
    REJECTED: 'Nhà tuyển dụng chưa chọn hồ sơ này.',
};

const nearDay = (value: string) => {
    const day = dayjs(value).startOf('day').diff(dayjs().startOf('day'), 'day');
    return day === 0 ? 'Hôm nay' : day === 1 ? 'Ngày mai' : null;
};
const dayLabel = (value: string) => nearDay(value) ?? dayjs(value).format('DD/MM');
const cvName = (url?: string) => (isExternalCv(url) ? 'Liên kết CV' : (url ?? '').replace(/^\d+-/, ''));
const isUpcoming = (row: ResumeRow) =>
    row.status === 'INTERVIEW' && Boolean(row.interviewAt) && dayjs(row.interviewAt).isAfter(dayjs());
const jobPlace = (row: ResumeRow) =>
    [
        row.companyName,
        row.job?.workMode && labelOf(WORK_MODE_LIST, row.job.workMode),
        row.job?.location && getCityName(row.job.location),
    ]
        .filter(Boolean)
        .join(' · ');

const Steps = ({ row }: { row: ResumeRow }) => {
    const current = STEP_OF[row.status] ?? 0;
    const final = row.status === 'ACCEPTED' || row.status === 'REJECTED';
    const steps = [
        { label: 'Đã nộp CV', icon: <PiPaperPlaneTilt /> },
        {
            label: current > 1 ? 'NTD đã xem' : row.status === 'PENDING' ? 'Chờ NTD xem' : 'Đang duyệt CV',
            icon: <PiEye />,
        },
        { label: 'Phỏng vấn', icon: <PiVideoCamera /> },
        { label: final ? RESUME_STATUS[row.status].label : 'Kết quả', icon: <PiTrophy /> },
    ];
    return (
        <ol className={t.steps}>
            {steps.map((step, index) => {
                // a rejection straight from the CV review never reached the interview step
                const skipped = index === 2 && row.status === 'REJECTED' && !row.interviewAt;
                const state = skipped || index > current ? 'todo' : index < current || final ? 'done' : 'now';
                return (
                    <li key={step.label} className={t[state]} aria-current={state === 'now' ? 'step' : undefined}>
                        <span className={t.stepDot}>{state === 'done' ? <PiCheck weight="bold" /> : step.icon}</span>
                        {step.label}
                    </li>
                );
            })}
        </ol>
    );
};

const StatusPill = ({ status }: { status: string }) => (
    <span className={`${t.pill} ${t[`status${status}`] ?? ''}`}>{RESUME_STATUS[status]?.label ?? status}</span>
);

const ApplicationCard = ({ row, onViewCv }: { row: ResumeRow; onViewCv: () => void }) => {
    const { remove } = useContext(AccountContext);
    const upcoming = isUpcoming(row);
    const withdraw = async () => {
        const res = await callWithdrawResume(String(row.id));
        if (+res.statusCode === 200) {
            remove(String(row.id));
            message.success({ content: 'Đã rút hồ sơ.', key: 'withdraw' });
        } else if (+res.statusCode !== 403) {
            message.error({ content: errorMessage(res.message, 'Chưa thể rút hồ sơ.'), key: 'withdraw' });
        }
    };
    return (
        <article className={t.application}>
            <header className={t.applicationHead}>
                <CompanyLogo name={row.companyName} logo={row.job?.companyLogo ?? undefined} size={52} />
                <div>
                    <h3>
                        {row.job?.name ?? 'Vị trí đã ứng tuyển'}
                        <StatusPill status={row.status} />
                        <MatchTag skills={row.job?.skills} />
                    </h3>
                    <p className={t.company}>{jobPlace(row)}</p>
                    <ul className={t.meta}>
                        {row.job && (
                            <li>
                                <PiWallet aria-hidden="true" />{' '}
                                {formatSalary(row.job.salary ?? 0, row.job.salaryMax, true)}
                            </li>
                        )}
                        <li>
                            <PiCalendarBlank aria-hidden="true" /> Nộp ngày {formatDate(row.createdAt)}
                        </li>
                        <li>
                            <PiFileText aria-hidden="true" /> {cvName(row.url)}
                        </li>
                    </ul>
                </div>
            </header>
            <Steps row={row} />
            <footer className={t.applicationFoot}>
                <p>
                    {row.status === 'INTERVIEW' && row.interviewAt ? (
                        <>
                            <PiClock aria-hidden="true" /> Phỏng vấn lúc{' '}
                            <strong>{dayjs(row.interviewAt).format('HH:mm DD/MM/YYYY')}</strong>
                            {upcoming && nearDay(row.interviewAt) && ` · ${nearDay(row.interviewAt)}`}
                        </>
                    ) : (
                        <>
                            <PiEye aria-hidden="true" />{' '}
                            {row.decisionNote ? `“${row.decisionNote}”` : STATUS_NOTE[row.status]}
                        </>
                    )}
                </p>
                <div className={t.actions}>
                    {row.job && (
                        <Link className={t.ghost} to={jobPath(row.job)}>
                            Xem JD
                        </Link>
                    )}
                    {isExternalCv(row.url) ? (
                        <a className={t.ghost} href={row.url} target="_blank" rel="noopener noreferrer">
                            Mở CV
                        </a>
                    ) : (
                        <button type="button" className={t.ghost} onClick={onViewCv}>
                            Xem CV
                        </button>
                    )}
                    {WITHDRAWABLE.includes(row.status) && (
                        <Popconfirm
                            title="Rút hồ sơ này?"
                            description="Nhà tuyển dụng sẽ không còn thấy CV của bạn cho vị trí này. Bạn có thể ứng tuyển lại sau."
                            okText="Rút hồ sơ"
                            cancelText="Giữ lại"
                            okButtonProps={{ danger: true }}
                            onConfirm={withdraw}
                        >
                            <button type="button" className={`${t.ghost} ${t.ghostDanger}`}>
                                Rút hồ sơ
                            </button>
                        </Popconfirm>
                    )}
                    {upcoming && row.meetingLink && (
                        <a
                            className={styles.btnPrimarySm}
                            href={row.meetingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                        >
                            <PiVideoCamera aria-hidden="true" /> Vào phòng họp
                        </a>
                    )}
                </div>
            </footer>
        </article>
    );
};

/** The nearest interview still ahead, if any (applications tab and profile sidebar). */
export const NextInterview = () => {
    const { rows } = useContext(AccountContext);
    const next = (rows ?? [])
        .filter(isUpcoming)
        .sort((a, b) => dayjs(a.interviewAt).valueOf() - dayjs(b.interviewAt).valueOf())[0];
    if (!next?.interviewAt) return null;
    return (
        <section className={t.interviewCard}>
            <header>
                <h2>
                    <PiCalendarBlank aria-hidden="true" /> Phỏng vấn sắp tới
                </h2>
                <span className={t.pillDark}>{dayLabel(next.interviewAt)}</span>
            </header>
            <div className={t.interviewBody}>
                <strong>
                    {next.companyName} · {next.job?.name}
                </strong>
                <span>{dayjs(next.interviewAt).format('HH:mm, DD/MM/YYYY')}</span>
                {next.decisionNote && <span>{next.decisionNote}</span>}
            </div>
            {next.meetingLink && (
                <a className={t.interviewJoin} href={next.meetingLink} target="_blank" rel="noopener noreferrer">
                    <PiVideoCamera aria-hidden="true" /> Vào phòng họp
                </a>
            )}
        </section>
    );
};

/** The two latest applications on the profile tab, with a way into the full list. */
export const RecentApplications = () => {
    const { rows, go } = useContext(AccountContext);
    if (!rows?.length) return null;
    return (
        <section className={t.card}>
            <header className={t.cardHead}>
                <div>
                    <h2 className={t.cardTitle}>
                        <PiPaperPlaneTilt aria-hidden="true" /> Hành trình ứng tuyển gần đây
                    </h2>
                    <p className={t.muted}>Trạng thái mới nhất từ các nhà tuyển dụng.</p>
                </div>
                <button type="button" className={styles.linkButton} onClick={() => go('user-resume')}>
                    Xem tất cả ({rows.length})
                </button>
            </header>
            <div className={t.recent}>
                {rows.slice(0, 2).map(row => (
                    <Link key={row.id} to="/ho-so?tab=user-resume" className={t.recentItem}>
                        <span className={t.recentTop}>
                            <StatusPill status={row.status} />
                            <small>
                                {isUpcoming(row) && row.interviewAt
                                    ? `${dayLabel(row.interviewAt)} · ${dayjs(row.interviewAt).format('HH:mm')}`
                                    : formatDate(row.createdAt)}
                            </small>
                        </span>
                        <span className={t.recentBody}>
                            <CompanyLogo name={row.companyName} logo={row.job?.companyLogo ?? undefined} size={36} />
                            <span>
                                <strong>
                                    {row.companyName} · {row.job?.name}
                                </strong>
                                {row.job && (
                                    <small>
                                        {[
                                            row.job.location && getCityName(row.job.location),
                                            formatSalary(row.job.salary ?? 0, row.job.salaryMax, true),
                                        ]
                                            .filter(Boolean)
                                            .join(' · ')}
                                    </small>
                                )}
                            </span>
                        </span>
                    </Link>
                ))}
            </div>
        </section>
    );
};

const UserResume = () => {
    const { rows } = useContext(AccountContext);
    const [group, setGroup] = useState('all');
    const [query, setQuery] = useState('');
    const [viewing, setViewing] = useState<ResumeRow | null>(null);

    if (rows === null) return <div className={styles.modalLoading}>Đang tải hồ sơ ứng tuyển…</div>;
    if (rows.length === 0) {
        return (
            <StatePanel
                compact
                icon={<FileTextOutlined />}
                title="Bạn chưa ứng tuyển vị trí nào"
                text="Khi bạn gửi CV cho nhà tuyển dụng, hồ sơ và trạng thái xử lý sẽ xuất hiện ở đây."
                action={
                    <Link className={styles.btnPrimarySm} to="/job">
                        Khám phá việc làm
                    </Link>
                }
            />
        );
    }

    const groups = GROUPS.map(item => ({
        ...item,
        count: rows.filter(row => item.statuses.includes(row.status)).length,
    }));
    const text = query.trim().toLowerCase();
    const visible = rows.filter(
        row =>
            (group === 'all' || GROUPS.find(item => item.key === group)?.statuses.includes(row.status)) &&
            (!text || `${row.job?.name ?? ''} ${row.companyName ?? ''}`.toLowerCase().includes(text)),
    );
    const seen = rows.filter(row => row.status !== 'PENDING').length;

    return (
        <div className={t.split}>
            <div className={t.column}>
                <div className={t.toolbar}>
                    <div className={t.filters} role="group" aria-label="Lọc theo trạng thái">
                        {[{ key: 'all', label: 'Tất cả', count: rows.length }, ...groups]
                            .filter(item => item.key === 'all' || item.count > 0)
                            .map(item => (
                                <button
                                    key={item.key}
                                    type="button"
                                    className={group === item.key ? t.filterOn : undefined}
                                    aria-pressed={group === item.key}
                                    onClick={() => setGroup(item.key)}
                                >
                                    {item.label} ({item.count})
                                </button>
                            ))}
                    </div>
                    <Input
                        className={t.search}
                        prefix={<PiMagnifyingGlass aria-hidden="true" />}
                        placeholder="Tìm vị trí hoặc công ty…"
                        aria-label="Tìm hồ sơ đã ứng tuyển"
                        allowClear
                        value={query}
                        onChange={event => setQuery(event.target.value)}
                    />
                </div>
                {visible.length === 0 ? (
                    <p className={t.empty}>Không có hồ sơ nào khớp bộ lọc.</p>
                ) : (
                    visible.map(row => <ApplicationCard key={row.id} row={row} onViewCv={() => setViewing(row)} />)
                )}
            </div>
            <aside className={t.column}>
                <NextInterview />
                <section className={t.card}>
                    <h2 className={t.cardTitle}>
                        <PiChartBar aria-hidden="true" /> Tóm tắt ứng tuyển
                    </h2>
                    <div className={t.stats}>
                        <div>
                            <strong>{rows.length}</strong>
                            <span>Hồ sơ đã nộp</span>
                        </div>
                        <div>
                            <strong className={t.accent}>{Math.round((seen * 100) / rows.length)}%</strong>
                            <span>Tỷ lệ NTD đã xem</span>
                        </div>
                    </div>
                </section>
            </aside>
            <CvViewerModal
                open={Boolean(viewing)}
                endpoint={viewing ? `/api/v1/resumes/${viewing.id}/document` : null}
                file={viewing?.url}
                name={viewing?.url}
                onClose={() => setViewing(null)}
            />
        </div>
    );
};

const SORTS = [
    { value: 'deadline', label: 'Hạn nộp gần nhất' },
    { value: 'newest', label: 'Mới đăng' },
];
// open jobs by nearest deadline first; closed or undated ones go last
const deadlineKey = (job: IJob) => {
    const time = job.endDate ? dayjs(job.endDate).valueOf() : NaN;
    return Number.isFinite(time) && time >= Date.now() ? time : Infinity;
};

const DueTag = ({ job }: { job: IJob }) => {
    if (!job.endDate) return null;
    const end = dayjs(job.endDate);
    const days = end.isBefore(dayjs()) ? -1 : end.startOf('day').diff(dayjs().startOf('day'), 'day');
    if (days > 7) return null;
    return (
        <span className={`${t.pill} ${days < 0 ? t.pillMuted : t.pillDanger}`}>
            <PiClock aria-hidden="true" />{' '}
            {days < 0 ? 'Đã hết hạn' : days === 0 ? 'Hết hạn hôm nay' : `Còn ${days} ngày`}
        </span>
    );
};

const SavedJobs = () => {
    const ids = useAppSelector(state => state.savedJob.ids);
    const [jobs, setJobs] = useState<IJob[] | null>(null);
    const [query, setQuery] = useState('');
    const [sort, setSort] = useState('deadline');

    useEffect(() => {
        (async () => {
            try {
                const res = await callFetchSavedJobs();
                setJobs(res.data ?? []);
            } catch {
                setJobs([]);
                message.error('Chưa thể tải việc làm đã lưu.');
            }
        })();
    }, []);

    if (jobs === null) return <div className={styles.modalLoading}>Đang tải việc làm đã lưu…</div>;
    const saved = jobs.filter(job => ids.includes(String(job.id)));
    if (saved.length === 0) {
        return (
            <StatePanel
                compact
                icon={<PiBookmarkSimple weight="bold" />}
                title="Chưa có việc làm nào được lưu"
                text="Nhấn biểu tượng dấu trang trên thẻ việc làm để lưu lại và xem sau."
                action={
                    <Link className={styles.btnPrimarySm} to="/job">
                        Tìm việc làm
                    </Link>
                }
            />
        );
    }
    const text = query.trim().toLowerCase();
    const visible = saved
        .filter(job => !text || `${job.name} ${job.company?.name ?? ''}`.toLowerCase().includes(text))
        .sort((a, b) =>
            sort === 'deadline'
                ? deadlineKey(a) - deadlineKey(b) || 0
                : dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
        );
    return (
        <>
            <div className={t.toolbar}>
                <Input
                    className={t.search}
                    prefix={<PiMagnifyingGlass aria-hidden="true" />}
                    placeholder="Tìm theo vị trí hoặc công ty đã lưu…"
                    aria-label="Tìm việc làm đã lưu"
                    allowClear
                    value={query}
                    onChange={event => setQuery(event.target.value)}
                />
                <label className={t.sort}>
                    Sắp xếp:
                    <Select value={sort} onChange={setSort} options={SORTS} popupMatchSelectWidth={false} />
                </label>
            </div>
            {visible.length === 0 ? (
                <p className={t.empty}>Không có việc làm đã lưu nào khớp “{query.trim()}”.</p>
            ) : (
                <div className={t.list}>
                    {visible.map(job => (
                        <JobRow
                            key={job.id}
                            job={job}
                            badges={
                                <>
                                    <DueTag job={job} />
                                    <MatchTag skills={job.skills?.map(skill => skill.name ?? '')} />
                                </>
                            }
                        />
                    ))}
                </div>
            )}
        </>
    );
};

const FollowedCompanies = () => {
    const ids = useAppSelector(state => state.followedCompany.ids);
    const [companies, setCompanies] = useState<ICompany[] | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const res = await callFetchFollowedCompanies();
                setCompanies(res.data ?? []);
            } catch {
                setCompanies([]);
                message.error('Chưa thể tải danh sách công ty đang theo dõi.');
            }
        })();
    }, []);

    if (companies === null) return <div className={styles.modalLoading}>Đang tải công ty đang theo dõi…</div>;
    const visible = companies.filter(company => ids.includes(String(company.id)));
    if (visible.length === 0) {
        return (
            <StatePanel
                compact
                icon={<BankOutlined />}
                title="Chưa theo dõi công ty nào"
                text="Nhấn biểu tượng trái tim trên thẻ công ty để theo dõi nhà tuyển dụng bạn quan tâm."
                action={
                    <Link className={styles.btnPrimarySm} to="/company">
                        Khám phá công ty
                    </Link>
                }
            />
        );
    }
    return (
        <div className={styles.followedGrid}>
            {visible.map(company => (
                <CompanyCard key={company.id} company={company} />
            ))}
        </div>
    );
};

const FREQUENCIES: { label: string; value: AlertFrequency }[] = [
    { label: 'Hằng ngày', value: 'DAILY' },
    { label: 'Mỗi 3 ngày', value: 'EVERY_3_DAYS' },
    { label: 'Hằng tuần', value: 'WEEKLY' },
];
const MILLION = 1_000_000;
const SALARY_OPTIONS = [
    { label: 'Không yêu cầu', value: 0 },
    ...[10, 15, 20, 30, 50].map(value => ({ label: `Từ ${value} triệu đ trở lên`, value: value * MILLION })),
];
const PREFERENCE_DEFAULTS = {
    location: '',
    workModes: [] as string[],
    minSalary: 0,
    frequency: 'WEEKLY' as AlertFrequency,
};
type AlertForm = typeof PREFERENCE_DEFAULTS & { skills: string[] };

/** Toggle buttons for a short list of choices; Form.Item passes value and onChange. */
const ChoiceGroup = ({
    label,
    options,
    multiple,
    value,
    onChange,
}: {
    label: string;
    options: { label: string; value: string }[];
    multiple?: boolean;
    value?: string | string[];
    onChange?: (value: string | string[]) => void;
}) => {
    const list = Array.isArray(value) ? value : [];
    return (
        <div className={t.filters} role="group" aria-label={label}>
            {options.map(option => {
                const on = multiple ? list.includes(option.value) : value === option.value;
                return (
                    <button
                        key={option.value}
                        type="button"
                        aria-pressed={on}
                        className={on ? t.filterOn : undefined}
                        onClick={() =>
                            onChange?.(
                                multiple
                                    ? on
                                        ? list.filter(item => item !== option.value)
                                        : [...list, option.value]
                                    : option.value,
                            )
                        }
                    >
                        {option.label}
                    </button>
                );
            })}
        </div>
    );
};

/** Open jobs matching the current settings: what the next alert e-mail draws from. */
const EmailPreview = ({ values }: { values: Partial<AlertForm> }) => {
    const [preview, setPreview] = useState<{ total: number; jobs: IJob[] } | null>(null);
    const skills = values.skills ?? [];
    const modes = values.workModes ?? [];
    const key = JSON.stringify([skills, values.location, modes, values.minSalary]);

    useEffect(() => {
        if (!skills.length) {
            setPreview({ total: 0, jobs: [] });
            return;
        }
        const filter = [openJobsFilter(), sfIn('skills.id', skills.map(Number)).toString()];
        if (values.location) filter.push(sfIn('location', [values.location]).toString());
        if (modes.length) filter.push(sfIn('workMode', modes).toString());
        // same rule as the e-mail: the top of the range reaches the minimum, or no salary is given
        if (values.minSalary)
            filter.push(
                `(salary >: ${values.minSalary} or salaryMax >: ${values.minSalary} or (salary : 0 and (salaryMax is null or salaryMax : 0)))`,
            );
        let live = true;
        (async () => {
            try {
                const res = await callFetchJob(
                    `page=1&size=3&sort=createdAt,desc&filter=${encodeURIComponent(filter.join(' and '))}`,
                );
                if (live) setPreview(res.data ? { total: res.data.meta.total, jobs: res.data.result } : null);
            } catch {
                if (live) setPreview(null);
            }
        })();
        return () => {
            live = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    return (
        <section className={t.card}>
            <h2 className={t.cardTitle}>
                <span className={t.iconTile}>
                    <PiEye aria-hidden="true" />
                </span>
                Xem trước email gợi ý
            </h2>
            <p className={t.muted}>Email tổng hợp việc làm mới khớp với cài đặt bên cạnh sẽ gồm các tin như:</p>
            <div className={t.previewBox}>
                {!skills.length ? (
                    <p className={t.muted}>Chọn ít nhất một kỹ năng để xem việc làm phù hợp.</p>
                ) : preview === null ? (
                    <p className={t.muted}>Chưa tải được việc làm gợi ý.</p>
                ) : (
                    <>
                        <strong>{preview.total} việc làm đang mở khớp cài đặt</strong>
                        {preview.jobs.length > 0 && (
                            <ul className={t.previewList}>
                                {preview.jobs.map(job => (
                                    <MiniJob key={job.id} job={job} />
                                ))}
                            </ul>
                        )}
                    </>
                )}
            </div>
        </section>
    );
};

const AlertHistory = ({ refresh }: { refresh: unknown }) => {
    const [sends, setSends] = useState<IJobAlertSend[] | null>(null);
    useEffect(() => {
        (async () => {
            try {
                const res = await callFetchAlertHistory();
                setSends(res.data ?? []);
            } catch {
                setSends([]);
            }
        })();
    }, [refresh]);
    return (
        <section className={t.card}>
            <h2 className={t.cardTitle}>
                <PiClockCounterClockwise aria-hidden="true" /> Lịch sử gửi gần đây
            </h2>
            {sends === null ? (
                <p className={t.muted}>Đang tải…</p>
            ) : sends.length === 0 ? (
                <p className={t.muted}>Chưa có email nào. Email được gửi lúc 8 giờ sáng khi có việc làm mới phù hợp.</p>
            ) : (
                <ul className={t.history}>
                    {sends.map(send => (
                        <li key={send.id}>
                            <span>{formatDate(send.sentAt)}</span>
                            <span className={t.pill}>{send.jobCount} việc làm mới</span>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
};

export const JobByEmail = ({
    compact,
    alert,
    alertOn,
}: {
    compact?: boolean;
    alert?: ReactNode;
    alertOn?: boolean;
}) => {
    const [form] = Form.useForm<AlertForm>();
    const user = useAppSelector(state => state.account.user);
    const [options, setOptions] = useState<{ label: string; value: string }[]>([]);
    const [subscriber, setSubscriber] = useState<ISubscribers | null>(null);
    const [saving, setSaving] = useState(false);
    const [plan, setPlan] = useState<IMyPlan | null>(null);
    const openUpgrade = useUpgradeModal();
    const values = Form.useWatch([], form) ?? {};
    const chosen = values.skills ?? [];

    // reloads when the alert switch flips: switching it off deletes the subscription on the server
    useEffect(() => {
        (async () => {
            try {
                const skills = await callFetchAllSkill('page=1&size=100&sort=name,asc');
                if (skills.data)
                    setOptions(
                        skills.data.result.map(skill => ({ label: skill.name || 'Kỹ năng', value: String(skill.id) })),
                    );
                const res = await callGetSubscriberSkills();
                setSubscriber(res.data ?? null);
                form.setFieldsValue({
                    skills: res.data?.skills.map(item => String(item.id)) ?? [],
                    location: res.data?.location ?? '',
                    workModes: res.data?.workModes ?? [],
                    minSalary: res.data?.minSalary ?? 0,
                    frequency: res.data?.frequency ?? 'WEEKLY',
                });
                const mine = await callFetchMyPlan();
                if (mine.data) setPlan(mine.data);
            } catch {
                message.error('Chưa thể tải thông tin nhận việc làm qua email.');
            }
        })();
    }, [form, alertOn]);

    const onFinish = async (form: AlertForm) => {
        const body: ISubscribers = {
            email: user.email,
            name: user.name,
            skills: form.skills.map(id => ({ id })),
            // the short form elsewhere has no preferences: leaving them out keeps what is stored
            ...(compact
                ? {}
                : {
                      location: form.location,
                      workModes: form.workModes,
                      minSalary: form.minSalary,
                      frequency: form.frequency,
                  }),
        };
        setSaving(true);
        try {
            const res = subscriber?.id
                ? await callUpdateSubscriber({ ...body, id: subscriber.id })
                : await callCreateSubscriber(body);
            // a 403 (e.g. e-mail not verified) already has its own toast from the axios interceptor
            if (+res.statusCode === 403) return;
            if (!res.data) throw new Error(res.message);
            setSubscriber(res.data);
            message.success(compact ? 'Đã lưu kỹ năng nhận thông tin việc làm.' : 'Đã lưu cài đặt nhận việc làm.');
        } catch {
            message.error('Chưa thể lưu thông tin. Vui lòng thử lại.');
        } finally {
            setSaving(false);
        }
    };

    const capped = plan && plan.alertSkillCap < 100;
    const label = (icon: ReactNode, text: string, extra?: ReactNode) => (
        <span className={t.fieldLabel}>
            <span>
                {icon} {text}
            </span>
            {extra}
        </span>
    );
    const fields = (
        <Form
            form={form}
            onFinish={onFinish}
            layout="vertical"
            className={compact ? styles.subscribeFormCompact : t.emailForm}
            requiredMark={false}
            initialValues={compact ? undefined : PREFERENCE_DEFAULTS}
        >
            <Form.Item
                label={
                    compact
                        ? 'Kỹ năng quan tâm'
                        : label(
                              <PiToolbox aria-hidden="true" />,
                              'Kỹ năng quan tâm',
                              <small>
                                  {chosen.length}
                                  {capped ? ` / ${plan.alertSkillCap}` : ''} kỹ năng
                              </small>,
                          )
                }
                name="skills"
                rules={[{ required: true, message: 'Vui lòng chọn ít nhất một kỹ năng.' }]}
            >
                <Select
                    mode="multiple"
                    allowClear
                    placeholder="Chọn kỹ năng của bạn"
                    options={options}
                    optionFilterProp="label"
                    maxTagCount={compact ? 'responsive' : undefined}
                    maxCount={plan?.alertSkillCap}
                />
            </Form.Item>
            {capped && (
                <p className={styles.subscribeIntro}>
                    Gói {plan.name} theo dõi tối đa <strong>{plan.alertSkillCap}</strong> kỹ năng.{' '}
                    <button type="button" className={styles.linkButton} onClick={openUpgrade}>
                        Nâng cấp để chọn thêm
                    </button>
                </p>
            )}
            {!compact && (
                <>
                    <div className={t.fieldGrid}>
                        <Form.Item label={label(<PiMapPin aria-hidden="true" />, 'Khu vực')} name="location">
                            <Select options={[{ label: 'Mọi khu vực', value: '' }, ...LOCATION_LIST]} />
                        </Form.Item>
                        <Form.Item
                            label={label(<PiCurrency aria-hidden="true" />, 'Mức lương tối thiểu')}
                            name="minSalary"
                        >
                            <Select options={SALARY_OPTIONS} />
                        </Form.Item>
                    </div>
                    <Form.Item
                        label={label(
                            <PiBriefcase aria-hidden="true" />,
                            'Hình thức làm việc',
                            <small>Không chọn: mọi hình thức</small>,
                        )}
                        name="workModes"
                    >
                        <ChoiceGroup multiple label="Hình thức làm việc" options={WORK_MODE_LIST} />
                    </Form.Item>
                    <Form.Item label={label(<PiClock aria-hidden="true" />, 'Tần suất nhận email')} name="frequency">
                        <ChoiceGroup label="Tần suất nhận email" options={FREQUENCIES} />
                    </Form.Item>
                </>
            )}
            <div className={compact ? undefined : t.formActions}>
                <Button type="primary" htmlType="submit" loading={saving} icon={compact ? undefined : <PiFloppyDisk />}>
                    {compact ? (subscriber?.id ? 'Cập nhật kỹ năng' : 'Đăng ký nhận tin') : 'Lưu cài đặt'}
                </Button>
            </div>
        </Form>
    );
    if (compact) return fields;
    return (
        <div className={t.split}>
            <div className={`${t.card} ${t.column}`}>
                {alert}
                {fields}
            </div>
            <aside className={t.column}>
                <EmailPreview values={values} />
                <AlertHistory refresh={subscriber?.lastSentAt} />
            </aside>
        </div>
    );
};

const TabLabel = ({ icon, text, count }: { icon: ReactNode; text: string; count?: number }) => (
    <span className={t.tabLabel}>
        {icon}
        {text}
        {count ? <span className={t.tabCount}>{count}</span> : null}
    </span>
);

/**
 * The candidate's account in one place: the profile plus everything the old account modal held. The active tab
 * lives in the URL (?tab=), so header links, e-mails and the back button all land on the right one.
 */
export const AccountTabs = ({
    profile,
    alert,
    alertOn,
    mySkills = [],
}: {
    profile: ReactNode;
    alert?: ReactNode;
    alertOn?: boolean;
    mySkills?: string[];
}) => {
    const [params, setParams] = useSearchParams();
    const asked = params.get('tab') as TabKey | null;
    const tab: TabKey = asked && TAB_KEYS.includes(asked) ? asked : 'profile';
    const savedCount = useAppSelector(state => state.savedJob.ids.length);
    const followedCount = useAppSelector(state => state.followedCompany.ids.length);
    const [rows, setRows] = useState<ResumeRow[] | null>(null);

    useEffect(() => {
        (async () => {
            try {
                const res = await callFetchResumeByUser();
                // newest first, so the profile's recent list and the applications tab agree
                setRows(
                    ((res.data?.result as ResumeRow[]) ?? []).sort(
                        (a, b) => dayjs(b.createdAt).valueOf() - dayjs(a.createdAt).valueOf(),
                    ),
                );
                if (!res.data) message.error('Chưa thể tải hồ sơ ứng tuyển.');
            } catch {
                setRows([]);
                message.error('Không thể kết nối để tải hồ sơ ứng tuyển.');
            }
        })();
    }, []);

    const go = (next: TabKey) => setParams(next === 'profile' ? {} : { tab: next });
    const remove = (id: string) => setRows(current => current?.filter(row => String(row.id) !== id) ?? null);

    return (
        <AccountContext.Provider value={{ rows, remove, go, mySkills }}>
            {/* the tab bar uses the deeper brand brown from the design, not the bright button orange */}
            <ConfigProvider
                theme={{
                    components: {
                        Tabs: {
                            itemColor: '#6B635C',
                            itemHoverColor: '#A8491D',
                            itemSelectedColor: '#A8491D',
                            itemActiveColor: '#A8491D',
                            inkBarColor: '#A8491D',
                        },
                    },
                }}
            >
                <Tabs
                    className={t.tabs}
                    activeKey={tab}
                    onChange={key => go(key as TabKey)}
                    items={[
                        {
                            key: 'profile',
                            label: <TabLabel icon={<PiUser />} text="Hồ sơ ứng viên" />,
                            children: profile,
                        },
                        {
                            key: 'user-resume',
                            label: (
                                <TabLabel icon={<PiPaperPlaneTilt />} text="Hồ sơ đã ứng tuyển" count={rows?.length} />
                            ),
                            children: <UserResume />,
                        },
                        {
                            key: 'saved-jobs',
                            label: <TabLabel icon={<PiBookmarkSimple />} text="Việc làm đã lưu" count={savedCount} />,
                            children: <SavedJobs />,
                        },
                        {
                            key: 'email-by-skills',
                            label: <TabLabel icon={<PiEnvelopeSimple />} text="Nhận việc qua email" />,
                            children: <JobByEmail alert={alert} alertOn={alertOn} />,
                        },
                        {
                            key: 'followed-companies',
                            label: <TabLabel icon={<PiBuildings />} text="Công ty theo dõi" count={followedCount} />,
                            children: <FollowedCompanies />,
                        },
                        {
                            key: 'my-plan',
                            label: <TabLabel icon={<PiCrown />} text="Gói của tôi" />,
                            children: <MyPlan />,
                        },
                    ]}
                />
            </ConfigProvider>
        </AccountContext.Provider>
    );
};
