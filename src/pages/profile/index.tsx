import { useCallback, useEffect, useMemo, useState } from 'react';
import { Button, Image, Popconfirm, Progress, Rate, Skeleton, Switch, Upload, message } from 'antd';
import type { UploadProps } from 'antd';
import {
    CameraOutlined,
    CheckCircleFilled,
    CloudUploadOutlined,
    DeleteOutlined,
    EditOutlined,
    FileTextOutlined,
    MinusCircleOutlined,
    PlusOutlined,
    ReloadOutlined,
    UserOutlined,
} from '@ant-design/icons';
import dayjs from 'dayjs';
import { Navigate } from 'react-router-dom';
import { callFetchMyProfile, callSaveMyProfile, callUploadSingleFile } from '@/config/api';
import { EXPERIENCE_LIST, LEVEL_LIST, errorMessage, CV_ACCEPT, CV_HINT, isCvFile } from '@/config/utils';
import { useAppDispatch, useAppSelector, useIsEmployer, useIsVip } from '@/redux/hooks';
import { VipBadge, VipFrame } from '@/components/client/vip';
import { fetchAccount } from '@/redux/slice/accountSlide';
import { IProfile, IProfileExperience, IProfileReference } from '@/types/backend';
import { StatePanel } from '@/components/client/decor';
import { useAuthModal } from '@/components/client/auth';
import { AccountTabs, NextInterview, RecentApplications } from '@/components/client/account.tabs';
import {
    Briefcase as PiBriefcase,
    Buildings as PiBuildings,
    CalendarBlank as PiCalendarBlank,
    ChartLineUp as PiChartLineUp,
    EnvelopeSimple as PiEnvelopeSimple,
    FileText as PiFileText,
    Flag as PiFlag,
    IdentificationBadge as PiIdentificationBadge,
    Toolbox as PiToolbox,
    MapPin as PiMapPin,
    Mountains as PiMountains,
    SealCheck as PiSealCheck,
    Target as PiTarget,
    User as PiUser,
    UsersThree as PiUsersThree,
} from '@phosphor-icons/react';
import CvViewerModal from '@/components/client/cv-viewer';
import UserAvatar, { avatarUrl } from '@/components/client/avatar';
import { JobSuggestion, TelegramCard } from './side-cards';
import { BasicModal, ExperienceModal, GoalsModal, ReferenceModal, SkillsModal } from './modals';
import ui from '@/styles/client.module.scss';
import p from '@/styles/profile.module.scss';

type Editing =
    | null
    | 'basic'
    | 'goals'
    | 'skills'
    | { kind: 'experience'; index: number | null }
    | { kind: 'reference'; index: number | null };

const month = (value?: string) =>
    value && /^\d{4}-\d{2}$/.test(value) ? `${value.slice(5)}/${value.slice(0, 4)}` : '';
const labelOf = (list: { label: string; value: string }[], value?: string | null) =>
    list.find(item => item.value === value)?.label;
// "Dario Amodei" -> "DA", "Nguyễn Văn Nam" -> "NN"
const initials = (name: string) => {
    const words = name.trim().split(/\s+/).filter(Boolean);
    return ((words[0]?.[0] ?? '') + (words.length > 1 ? words[words.length - 1][0] : '')).toUpperCase();
};
const LEVEL_TIPS = ['Cơ bản', 'Khá', 'Tốt', 'Rất tốt', 'Chuyên gia'];
const MAX_CVS = 3;

const Card = ({
    title,
    icon,
    action,
    children,
}: {
    title: string;
    icon: React.ReactNode;
    action?: React.ReactNode;
    children: React.ReactNode;
}) => (
    <section className={p.card}>
        <header className={p.cardHead}>
            <h2>
                {icon}
                {title}
            </h2>
            {action}
        </header>
        {children}
    </section>
);

const EditButton = ({
    label,
    onClick,
    icon = <EditOutlined />,
}: {
    label: string;
    onClick: () => void;
    icon?: React.ReactNode;
}) => (
    <button type="button" className={p.iconButton} onClick={onClick} aria-label={label} title={label}>
        {icon}
    </button>
);

const ProfilePage = () => {
    const dispatch = useAppDispatch();
    const { isAuthenticated, isLoading } = useAppSelector(state => state.account);
    const isEmployer = useIsEmployer();
    const isVip = useIsVip();
    const openAuth = useAuthModal();
    const [profile, setProfile] = useState<IProfile | null>(null);
    const [status, setStatus] = useState<'loading' | 'error' | 'ready'>('loading');
    const [editing, setEditing] = useState<Editing>(null);
    const [cvPercent, setCvPercent] = useState<number | null>(null);
    const [viewingCv, setViewingCv] = useState<number | null>(null);
    const [avatarBusy, setAvatarBusy] = useState(false);

    const load = useCallback(async () => {
        setStatus('loading');
        try {
            const res = await callFetchMyProfile();
            if (!res.data) throw new Error();
            setProfile(res.data);
            setStatus('ready');
        } catch {
            setStatus('error');
        }
    }, []);
    useEffect(() => {
        if (isAuthenticated) load();
    }, [isAuthenticated, load]);

    const save = async (patch: Partial<IProfile>) => {
        if (!profile) return false;
        const { email: _email, updatedAt: _updatedAt, ...body } = { ...profile, ...patch };
        try {
            const res = await callSaveMyProfile(body);
            if (!res.data) throw new Error(errorMessage(res.message, 'Chưa thể lưu hồ sơ. Vui lòng thử lại.'));
            if (res.data.name !== profile.name || res.data.avatar !== profile.avatar) dispatch(fetchAccount());
            setProfile(res.data);
            message.success('Đã lưu hồ sơ.');
            return true;
        } catch (error) {
            message.error({
                content: (error instanceof Error && error.message) || 'Vui lòng thử lại.',
                key: 'Chưa thể lưu hồ sơ',
                duration: 4,
            });
            return false;
        }
    };

    const changeAvatar = async (file: File) => {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
            message.error('Ảnh đại diện chỉ nhận JPG, PNG hoặc WEBP.');
            return;
        }
        if (file.size > 2 * 1024 * 1024) {
            message.error('Ảnh đại diện tối đa 2MB.');
            return;
        }
        setAvatarBusy(true);
        try {
            const res = await callUploadSingleFile(file, 'avatar');
            if (!res.data?.fileName) throw new Error();
            await save({ avatar: res.data.fileName });
        } catch {
            message.error({ content: 'Vui lòng thử lại.', key: 'Chưa tải được ảnh', duration: 4 });
        } finally {
            setAvatarBusy(false);
        }
    };

    const toggleVisible = (checked: boolean) => save({ visibleToEmployers: checked });

    const toggleAlert = (checked: boolean) => save({ jobAlert: checked });

    const upsert = <T,>(list: T[], index: number | null, item: T) =>
        index === null ? [...list, item] : list.map((current, position) => (position === index ? item : current));

    const uploadProps: UploadProps = {
        accept: CV_ACCEPT,
        maxCount: 1,
        showUploadList: false,
        disabled: cvPercent !== null,
        beforeUpload: file => {
            if ((profile?.cvs.length ?? 0) >= MAX_CVS) {
                message.error(`Hồ sơ giữ tối đa ${MAX_CVS} tệp. Hãy xóa bớt một tệp trước.`);
                return Upload.LIST_IGNORE;
            }
            if (!isCvFile(file.name)) {
                message.error(`Tệp cần là ${CV_HINT}.`);
                return Upload.LIST_IGNORE;
            }
            if (file.size > 5 * 1024 * 1024) {
                message.error('Mỗi tệp tối đa 5 MB.');
                return Upload.LIST_IGNORE;
            }
            return true;
        },
        customRequest: async ({ file }) => {
            const picked = file as File;
            setCvPercent(0);
            try {
                const res = await callUploadSingleFile(picked, 'resume', setCvPercent);
                if (!res.data) throw new Error(errorMessage(res.message, 'Tải tệp chưa thành công.'));
                await save({ cvs: [...(profile?.cvs ?? []), { url: res.data.fileName, name: picked.name }] });
            } catch (error) {
                message.error({
                    content: (error instanceof Error && error.message) || 'Vui lòng thử lại.',
                    key: 'Tải tệp chưa thành công',
                    duration: 4,
                });
            } finally {
                setCvPercent(null);
            }
        },
    };

    const checklist = useMemo(
        () =>
            profile
                ? [
                      {
                          label: 'Thông tin cơ bản',
                          done: Boolean(
                              profile.headline &&
                              profile.experience &&
                              profile.level &&
                              profile.industry &&
                              profile.occupation,
                          ),
                          open: () => setEditing('basic'),
                      },
                      {
                          label: 'Mục tiêu nghề nghiệp',
                          done: profile.shortGoals.length + profile.longGoals.length > 0,
                          open: () => setEditing('goals'),
                      },
                      {
                          label: 'Kinh nghiệm làm việc',
                          done: profile.experiences.length > 0 || profile.experience === 'NONE',
                          open: () => setEditing({ kind: 'experience', index: null }),
                      },
                      { label: 'Kỹ năng', done: profile.skills.length > 0, open: () => setEditing('skills') },
                      {
                          label: 'Người tham khảo',
                          done: profile.references.length > 0,
                          open: () => setEditing({ kind: 'reference', index: null }),
                      },
                      { label: 'CV của bạn', done: profile.cvs.length > 0, open: undefined },
                  ]
                : [],
        [profile],
    );
    const percent = checklist.length
        ? Math.round((checklist.filter(item => item.done).length * 100) / checklist.length)
        : 0;

    if (isLoading)
        return (
            <div className={`${ui.container} ${p.page}`}>
                <Skeleton active paragraph={{ rows: 8 }} />
            </div>
        );
    if (isEmployer) return <Navigate to="/admin" replace />;
    if (!isAuthenticated) {
        return (
            <div className={`${ui.container} ${p.page}`}>
                <StatePanel
                    icon={<UserOutlined />}
                    title="Đăng nhập để quản lý hồ sơ"
                    text="Tạo hồ sơ một lần, ứng tuyển nhanh hơn ở mọi vị trí."
                    action={
                        <button type="button" className={ui.btnPrimarySm} onClick={() => openAuth('login')}>
                            Đăng nhập
                        </button>
                    }
                />
            </div>
        );
    }
    // every state of the profile still shows the other account tabs
    const page = (content: React.ReactNode) => (
        <div className={`${ui.container} ${p.page}`}>
            <h1 className={p.pageTitle}>Quản lý hồ sơ</h1>
            <AccountTabs
                profile={content}
                alertOn={profile?.jobAlert}
                mySkills={profile?.skills.map(skill => skill.name)}
                alert={
                    profile && (
                        <div className={p.alertBanner}>
                            <span className={p.alertIcon}>
                                <PiEnvelopeSimple aria-hidden="true" />
                            </span>
                            <div>
                                <strong id="alert-label">
                                    {profile.jobAlert ? 'Thông báo việc làm đang bật' : 'Thông báo việc làm đang tắt'}
                                </strong>
                                <small>
                                    Gửi tới <b>{profile.email}</b>
                                </small>
                            </div>
                            <Switch checked={profile.jobAlert} onChange={toggleAlert} aria-labelledby="alert-label" />
                        </div>
                    )
                }
            />
        </div>
    );

    if (status === 'loading' || !profile) {
        return page(
            <>
                {status === 'error' ? (
                    <StatePanel
                        icon={<ReloadOutlined />}
                        title="Chưa tải được hồ sơ"
                        text="Vui lòng kiểm tra kết nối và thử lại."
                        action={
                            <button type="button" className={ui.btnOutline} onClick={load}>
                                Thử lại
                            </button>
                        }
                    />
                ) : (
                    <Skeleton active paragraph={{ rows: 8 }} />
                )}
            </>,
        );
    }

    const chips = [
        { icon: <PiCalendarBlank />, text: profile.age ? `${profile.age} tuổi` : null },
        {
            icon: <PiUser />,
            text: ({ MALE: 'Nam', FEMALE: 'Nữ', OTHER: 'Khác' } as Record<string, string>)[profile.gender ?? ''],
        },
        { icon: <PiMapPin />, text: profile.address },
        { icon: <PiBriefcase />, text: labelOf(EXPERIENCE_LIST, profile.experience) },
        { icon: <PiChartLineUp />, text: labelOf(LEVEL_LIST, profile.level) },
        { icon: <PiBuildings />, text: profile.industry },
        { icon: <PiIdentificationBadge />, text: profile.occupation },
    ].filter(chip => chip.text);
    const experience = editing && typeof editing === 'object' && editing.kind === 'experience' ? editing : null;
    const reference = editing && typeof editing === 'object' && editing.kind === 'reference' ? editing : null;

    return page(
        <>
            <div className={p.layout}>
                <div className={p.main}>
                    <section className={`${p.card} ${p.hero}`}>
                        <div className={p.avatarBox}>
                            <VipFrame vip={isVip}>
                                <div className={p.avatarFrame}>
                                    {profile.avatar ? (
                                        <Image
                                            rootClassName={p.avatarRoot}
                                            className={p.avatarPhoto}
                                            src={avatarUrl(profile.avatar)}
                                            width={80}
                                            height={80}
                                            alt={`Ảnh đại diện của ${profile.name}`}
                                            preview={{ mask: 'Xem' }}
                                        />
                                    ) : (
                                        <UserAvatar name={profile.name} className={p.avatar} />
                                    )}
                                    <Upload
                                        accept=".jpg,.jpeg,.png,.webp"
                                        showUploadList={false}
                                        disabled={avatarBusy}
                                        beforeUpload={file => {
                                            changeAvatar(file);
                                            return Upload.LIST_IGNORE;
                                        }}
                                    >
                                        <button
                                            type="button"
                                            className={p.avatarEdit}
                                            disabled={avatarBusy}
                                            aria-label="Đổi ảnh đại diện"
                                            title="Đổi ảnh đại diện"
                                        >
                                            <CameraOutlined />
                                        </button>
                                    </Upload>
                                </div>
                            </VipFrame>
                            {profile.avatar && (
                                <Popconfirm
                                    title="Xoá ảnh đại diện?"
                                    okText="Xoá"
                                    cancelText="Huỷ"
                                    onConfirm={() => save({ avatar: null })}
                                >
                                    <button type="button" className={p.avatarRemove}>
                                        Xoá ảnh
                                    </button>
                                </Popconfirm>
                            )}
                        </div>
                        <div className={p.heroBody}>
                            <div className={p.heroTop}>
                                <div>
                                    <h2>
                                        {profile.name}
                                        {isVip && (
                                            <>
                                                {' '}
                                                <VipBadge />
                                            </>
                                        )}
                                    </h2>
                                    <p className={profile.headline ? undefined : p.placeholder}>
                                        {profile.headline || 'Thêm chức danh của bạn'}
                                    </p>
                                </div>
                                <EditButton label="Sửa thông tin cơ bản" onClick={() => setEditing('basic')} />
                            </div>
                            {chips.length > 0 ? (
                                <ul className={p.chips}>
                                    {chips.map(chip => (
                                        <li key={chip.text}>
                                            {chip.icon}
                                            {chip.text}
                                        </li>
                                    ))}
                                </ul>
                            ) : (
                                <p className={p.placeholder}>
                                    Bổ sung kinh nghiệm, cấp bậc, lĩnh vực và ngành nghề để nhà tuyển dụng hiểu bạn hơn.
                                </p>
                            )}
                        </div>
                        <div className={p.toggles}>
                            <div className={p.toggle}>
                                <div>
                                    <strong id="alert-toggle">
                                        {profile.jobAlert
                                            ? 'Đang bật thông báo việc làm'
                                            : 'Thông báo việc làm đang tắt'}
                                    </strong>
                                    <small>
                                        Nhận email khi có việc làm phù hợp với kỹ năng bạn chọn, gửi tới {profile.email}
                                        .
                                    </small>
                                </div>
                                <Switch
                                    checked={profile.jobAlert}
                                    onChange={toggleAlert}
                                    aria-labelledby="alert-toggle"
                                />
                            </div>
                            <div className={p.toggle}>
                                <div>
                                    <strong id="visible-label">Cho phép nhà tuyển dụng tìm thấy hồ sơ</strong>
                                    <small>
                                        Nhà tuyển dụng đã được duyệt xem được hồ sơ, CV và email của bạn. Tắt bất cứ lúc
                                        nào.
                                    </small>
                                </div>
                                <Switch
                                    checked={profile.visibleToEmployers}
                                    onChange={toggleVisible}
                                    aria-labelledby="visible-label"
                                />
                            </div>
                        </div>
                    </section>

                    <RecentApplications />

                    <Card
                        title="Mục tiêu nghề nghiệp"
                        icon={<PiTarget aria-hidden="true" />}
                        action={<EditButton label="Sửa mục tiêu nghề nghiệp" onClick={() => setEditing('goals')} />}
                    >
                        {profile.shortGoals.length + profile.longGoals.length === 0 ? (
                            <p className={p.placeholder}>
                                Chưa có mục tiêu nghề nghiệp. Hãy chia sẻ bạn muốn đi đến đâu.
                            </p>
                        ) : (
                            <div className={p.goals}>
                                <div>
                                    <h3>
                                        <PiFlag aria-hidden="true" /> Mục tiêu ngắn hạn
                                    </h3>
                                    {profile.shortGoals.length ? (
                                        <ul>
                                            {profile.shortGoals.map(goal => (
                                                <li key={goal}>{goal}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className={p.placeholder}>Chưa có.</p>
                                    )}
                                </div>
                                <div>
                                    <h3>
                                        <PiMountains aria-hidden="true" /> Mục tiêu dài hạn
                                    </h3>
                                    {profile.longGoals.length ? (
                                        <ul>
                                            {profile.longGoals.map(goal => (
                                                <li key={goal}>{goal}</li>
                                            ))}
                                        </ul>
                                    ) : (
                                        <p className={p.placeholder}>Chưa có.</p>
                                    )}
                                </div>
                            </div>
                        )}
                    </Card>

                    <Card
                        title="Kinh nghiệm làm việc"
                        icon={<PiBriefcase aria-hidden="true" />}
                        action={
                            <EditButton
                                label="Thêm kinh nghiệm"
                                icon={<PlusOutlined />}
                                onClick={() => setEditing({ kind: 'experience', index: null })}
                            />
                        }
                    >
                        {profile.experiences.length === 0 ? (
                            <div className={p.emptyExperience}>
                                <p>Chưa có kinh nghiệm làm việc</p>
                                <Button
                                    icon={<PlusOutlined />}
                                    onClick={() => setEditing({ kind: 'experience', index: null })}
                                >
                                    Thêm kinh nghiệm
                                </Button>
                            </div>
                        ) : (
                            <ol className={p.timeline}>
                                {profile.experiences.map((item, index) => (
                                    <li key={`${item.company}-${item.fromMonth}-${index}`}>
                                        <div className={p.timelineBody}>
                                            <strong>{item.title}</strong>
                                            <span>{item.company}</span>
                                            <small>
                                                {month(item.fromMonth)} –{' '}
                                                {item.current ? 'Hiện tại' : month(item.toMonth) || 'chưa rõ'}
                                            </small>
                                            {item.description && <p>{item.description}</p>}
                                        </div>
                                        <div className={p.rowActions}>
                                            <EditButton
                                                label="Sửa kinh nghiệm"
                                                onClick={() => setEditing({ kind: 'experience', index })}
                                            />
                                            <Popconfirm
                                                title="Xóa kinh nghiệm này?"
                                                okText="Xóa"
                                                cancelText="Hủy"
                                                onConfirm={() =>
                                                    save({
                                                        experiences: profile.experiences.filter(
                                                            (_, position) => position !== index,
                                                        ),
                                                    })
                                                }
                                            >
                                                <button
                                                    type="button"
                                                    className={p.iconButton}
                                                    aria-label="Xóa kinh nghiệm"
                                                    title="Xóa"
                                                >
                                                    <DeleteOutlined />
                                                </button>
                                            </Popconfirm>
                                        </div>
                                    </li>
                                ))}
                            </ol>
                        )}
                    </Card>

                    <Card
                        title="Kỹ năng & mức thành thạo"
                        icon={<PiToolbox aria-hidden="true" />}
                        action={<EditButton label="Sửa kỹ năng" onClick={() => setEditing('skills')} />}
                    >
                        {profile.skills.length === 0 ? (
                            <p className={p.placeholder}>
                                Chưa có kỹ năng. Thêm quản lý thời gian, giao tiếp tiếng Anh, công cụ bạn dùng…
                            </p>
                        ) : (
                            <ul className={p.skills}>
                                {profile.skills.map(skill => (
                                    <li key={skill.name}>
                                        <span>{skill.name}</span>
                                        <Rate
                                            disabled
                                            value={skill.level}
                                            tooltips={LEVEL_TIPS}
                                            aria-label={`Mức ${skill.level}/5`}
                                        />
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    <Card
                        title="Người tham khảo"
                        icon={<PiUsersThree aria-hidden="true" />}
                        action={
                            <EditButton
                                label="Thêm người tham khảo"
                                icon={<PlusOutlined />}
                                onClick={() => setEditing({ kind: 'reference', index: null })}
                            />
                        }
                    >
                        {profile.references.length === 0 ? (
                            <p className={p.placeholder}>Chưa có người tham khảo.</p>
                        ) : (
                            <ul className={p.references}>
                                {profile.references.map((item, index) => (
                                    <li key={`${item.name}-${index}`}>
                                        <span className={p.refAvatar} aria-hidden="true">
                                            {initials(item.name)}
                                        </span>
                                        <div className={p.refBody}>
                                            <strong>{item.name}</strong>
                                            <span>
                                                {[item.title, item.company].filter(Boolean).join(' · ') ||
                                                    'Chưa cập nhật chức vụ'}
                                            </span>
                                            {(item.phone || item.email) && (
                                                <small>
                                                    {item.phone && (
                                                        <a href={`tel:${item.phone.replace(/[^\d+]/g, '')}`}>
                                                            {item.phone}
                                                        </a>
                                                    )}
                                                    {item.email && <a href={`mailto:${item.email}`}>{item.email}</a>}
                                                </small>
                                            )}
                                        </div>
                                        <div className={p.rowActions}>
                                            <EditButton
                                                label="Sửa người tham khảo"
                                                onClick={() => setEditing({ kind: 'reference', index })}
                                            />
                                            <Popconfirm
                                                title="Xóa người tham khảo này?"
                                                okText="Xóa"
                                                cancelText="Hủy"
                                                onConfirm={() =>
                                                    save({
                                                        references: profile.references.filter(
                                                            (_, position) => position !== index,
                                                        ),
                                                    })
                                                }
                                            >
                                                <button
                                                    type="button"
                                                    className={p.iconButton}
                                                    aria-label="Xóa người tham khảo"
                                                    title="Xóa"
                                                >
                                                    <DeleteOutlined />
                                                </button>
                                            </Popconfirm>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </Card>

                    <Card
                        title={`CV và chứng chỉ (${profile.cvs.length}/${MAX_CVS})`}
                        icon={<PiFileText aria-hidden="true" />}
                    >
                        {profile.cvs.length > 0 && (
                            <ul className={p.cvList}>
                                {profile.cvs.map((cv, index) => (
                                    <li key={cv.url} className={p.cvFile}>
                                        <span className={p.cvIcon} aria-hidden="true">
                                            <FileTextOutlined />
                                        </span>
                                        <div>
                                            <strong>{cv.name || cv.url}</strong>
                                            <small>
                                                {cv.updatedAt
                                                    ? `Cập nhật ${dayjs(cv.updatedAt).format('DD/MM/YYYY')}`
                                                    : 'Đã tải lên'}
                                            </small>
                                        </div>
                                        <div className={p.rowActions}>
                                            <button
                                                type="button"
                                                className={ui.btnOutline}
                                                onClick={() => setViewingCv(index)}
                                            >
                                                Xem
                                            </button>
                                            <Popconfirm
                                                title="Xóa tệp này khỏi hồ sơ?"
                                                okText="Xóa"
                                                cancelText="Hủy"
                                                onConfirm={() =>
                                                    save({
                                                        cvs: profile.cvs.filter((_, position) => position !== index),
                                                    })
                                                }
                                            >
                                                <Button
                                                    danger
                                                    type="text"
                                                    icon={<DeleteOutlined />}
                                                    aria-label={`Xóa ${cv.name || 'tệp'}`}
                                                />
                                            </Popconfirm>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                        {cvPercent !== null ? (
                            <div className={p.cvBusy}>
                                <FileTextOutlined aria-hidden="true" />
                                <div>
                                    <strong>Đang tải tệp…</strong>
                                    <Progress percent={cvPercent} strokeColor="#E3763C" size="small" />
                                </div>
                            </div>
                        ) : profile.cvs.length === 0 ? (
                            <Upload.Dragger {...uploadProps} className={p.dragger}>
                                <p className={p.draggerIcon}>
                                    <CloudUploadOutlined />
                                </p>
                                <p>
                                    <strong>Kéo thả tệp vào đây hoặc bấm để chọn</strong>
                                </p>
                                <p className={p.placeholder}>
                                    {CV_HINT} · tối đa {MAX_CVS} tệp, mỗi tệp 5 MB
                                </p>
                                <p className={p.placeholder}>Ví dụ: CV tiếng Anh, CV tiếng Việt, chứng chỉ IELTS</p>
                            </Upload.Dragger>
                        ) : profile.cvs.length < MAX_CVS ? (
                            <div className={p.cvAdd}>
                                <Upload {...uploadProps}>
                                    <Button icon={<CloudUploadOutlined />}>Thêm tệp</Button>
                                </Upload>
                                <small className={p.placeholder}>{CV_HINT} · mỗi tệp tối đa 5 MB</small>
                            </div>
                        ) : (
                            <small className={p.placeholder}>
                                Hồ sơ đã đủ {MAX_CVS} tệp. Xóa bớt một tệp để thêm tệp khác.
                            </small>
                        )}
                    </Card>
                </div>

                <aside className={p.side}>
                    <NextInterview />
                    <section className={p.card}>
                        <header className={p.cardHead}>
                            <h2>
                                <PiSealCheck aria-hidden="true" />
                                Hoàn thiện hồ sơ
                            </h2>
                        </header>
                        <div className={p.percent}>
                            <Progress type="circle" percent={percent} size={96} strokeColor="#E3763C" />
                        </div>
                        <ul className={p.checklist}>
                            {checklist.map(item => (
                                <li key={item.label} className={item.done ? p.done : undefined}>
                                    {item.done ? (
                                        <CheckCircleFilled aria-hidden="true" />
                                    ) : (
                                        <MinusCircleOutlined aria-hidden="true" />
                                    )}
                                    {item.open && !item.done ? (
                                        <button type="button" onClick={item.open}>
                                            {item.label}
                                        </button>
                                    ) : (
                                        <span>{item.label}</span>
                                    )}
                                </li>
                            ))}
                        </ul>
                    </section>
                    <JobSuggestion
                        name={profile.name}
                        skills={profile.skills.map(skill => skill.name)}
                        onAddSkills={() => setEditing('skills')}
                    />
                    <TelegramCard alertOn={profile.jobAlert} headline={profile.headline} />
                </aside>
            </div>

            <CvViewerModal
                open={viewingCv !== null}
                endpoint={`/api/v1/me/profile/cv?index=${viewingCv ?? 0}`}
                file={profile.cvs[viewingCv ?? 0]?.url}
                name={profile.cvs[viewingCv ?? 0]?.name}
                onClose={() => setViewingCv(null)}
            />
            <BasicModal open={editing === 'basic'} onClose={() => setEditing(null)} profile={profile} onSave={save} />
            <GoalsModal open={editing === 'goals'} onClose={() => setEditing(null)} profile={profile} onSave={save} />
            <SkillsModal
                open={editing === 'skills'}
                onClose={() => setEditing(null)}
                skills={profile.skills}
                onSave={skills => save({ skills })}
            />
            <ExperienceModal
                open={Boolean(experience)}
                onClose={() => setEditing(null)}
                value={experience && experience.index !== null ? profile.experiences[experience.index] : null}
                onSave={(item: IProfileExperience) =>
                    save({ experiences: upsert(profile.experiences, experience?.index ?? null, item) })
                }
            />
            <ReferenceModal
                open={Boolean(reference)}
                onClose={() => setEditing(null)}
                value={reference && reference.index !== null ? profile.references[reference.index] : null}
                onSave={(item: IProfileReference) =>
                    save({ references: upsert(profile.references, reference?.index ?? null, item) })
                }
            />
        </>,
    );
};

export default ProfilePage;
