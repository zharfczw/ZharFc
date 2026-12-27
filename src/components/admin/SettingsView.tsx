import { useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { KeyRound, Pencil, Plus, Trash2, Upload, X } from 'lucide-react';
import { ImageWithFallback } from '../ImageWithFallback';
import { changeAdminPassword } from '../../lib/adminAuth';
import {
  deleteSponsor,
  saveClubProfile,
  saveSponsor,
} from '../../lib/data';
import { getReadableErrorMessage } from '../../lib/firebase';
import {
  clearLocalOriginalCrest,
  deleteLocalMemberPhoto,
  readFileAsExactDataUrl,
  saveLocalMemberPhoto,
  saveLocalOriginalCrest,
} from '../../lib/localMedia';
import {
  CLUB_ASSETS,
  SPONSOR_TIER_LABELS,
  VALIDATION_LIMITS,
  type ClubProfile,
  type SponsorRecord,
  type SponsorTier,
} from '../../lib/types';

interface SettingsViewProps {
  profile: ClubProfile;
  adminUsername: string;
  localCrestUrl: string;
  localAboutPhotos: Record<string, string>;
  sponsors: SponsorRecord[];
  onRefresh: () => Promise<void>;
  onAdminUsernameUpdated: (username: string) => void;
  onLocalCrestChanged: (dataUrl: string) => void;
  onRefreshLocalAboutPhotos: () => Promise<void>;
  onNotify: (kind: 'success' | 'error', text: string) => void;
}

const EMPTY_SPONSOR = {
  name: '',
  tier: 'community' as SponsorTier,
  websiteUrl: '',
  contribution: '',
  visible: true,
};

export function SettingsView({
  profile,
  adminUsername,
  localCrestUrl,
  localAboutPhotos,
  sponsors,
  onRefresh,
  onAdminUsernameUpdated,
  onLocalCrestChanged,
  onRefreshLocalAboutPhotos,
  onNotify,
}: SettingsViewProps) {
  const [form, setForm] = useState<ClubProfile>({ ...profile });
  const [savingProfile, setSavingProfile] = useState(false);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const aboutTrainingInputRef = useRef<HTMLInputElement | null>(null);
  const aboutKitInputRef = useRef<HTMLInputElement | null>(null);
  const [savingAboutSlot, setSavingAboutSlot] = useState<'training' | 'kit' | null>(null);

  const [sponsorModalOpen, setSponsorModalOpen] = useState(false);
  const [editingSponsorId, setEditingSponsorId] = useState<string | null>(null);
  const [sponsorForm, setSponsorForm] = useState(EMPTY_SPONSOR);
  const [savingSponsor, setSavingSponsor] = useState(false);

  const [newUsername, setNewUsername] = useState(adminUsername);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [savingLogin, setSavingLogin] = useState(false);

  async function handleUpdateLogin(e: FormEvent) {
    e.preventDefault();
    if (newPassword.length < 8) {
      onNotify('error', 'New password must be at least 8 characters.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      onNotify('error', 'New passwords do not match.');
      return;
    }
    setSavingLogin(true);
    try {
      const updated = await changeAdminPassword({
        currentPassword,
        newUsername: newUsername.trim(),
        newPassword,
      });
      onAdminUsernameUpdated(updated.username);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      onNotify('success', 'Admin login updated successfully.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSavingLogin(false);
    }
  }

  async function handleSaveProfile(e: FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await saveClubProfile(form);
      await onRefresh();
      onNotify('success', 'Club profile saved and published to the public website.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleLogoFileChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Please select a PNG, JPG, SVG, or WebP logo file.');
      return;
    }
    try {
      const exactDataUrl = await readFileAsExactDataUrl(file);
      await saveLocalOriginalCrest(exactDataUrl);
      onLocalCrestChanged(exactDataUrl);
      onNotify('success', 'Original Zhar FC logo loaded pixel-exact with zero modifications.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      if (logoInputRef.current) logoInputRef.current.value = '';
    }
  }

  async function handleRemoveLocalLogo() {
    try {
      await clearLocalOriginalCrest();
      onLocalCrestChanged('');
      onNotify('success', 'Removed browser-saved logo file.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  function openAddSponsor() {
    setEditingSponsorId(null);
    setSponsorForm(EMPTY_SPONSOR);
    setSponsorModalOpen(true);
  }

  function openEditSponsor(s: SponsorRecord) {
    setEditingSponsorId(s.id);
    setSponsorForm({
      name: s.name,
      tier: s.tier,
      websiteUrl: s.websiteUrl,
      contribution: s.contribution,
      visible: s.visible,
    });
    setSponsorModalOpen(true);
  }

  async function handleSaveSponsor(e: FormEvent) {
    e.preventDefault();
    setSavingSponsor(true);
    try {
      await saveSponsor(sponsorForm, editingSponsorId ?? undefined);
      await onRefresh();
      setSponsorModalOpen(false);
      onNotify('success', editingSponsorId ? 'Sponsor updated.' : 'Sponsor added.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSavingSponsor(false);
    }
  }

  async function handleDeleteSponsor(id: string) {
    try {
      await deleteSponsor(id);
      await onRefresh();
      onNotify('success', 'Sponsor removed.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    }
  }

  async function handleToggleAboutImage(slot: 'training' | 'kit', show: boolean) {
    setSavingAboutSlot(slot);
    try {
      const nextProfile: ClubProfile = {
        ...profile,
        ...form,
        showAboutTrainingImage: slot === 'training' ? show : form.showAboutTrainingImage !== false,
        showAboutKitImage: slot === 'kit' ? show : form.showAboutKitImage !== false,
      };
      if (!show && localAboutPhotos[slot]) {
        await deleteLocalMemberPhoto('about', slot);
        await onRefreshLocalAboutPhotos();
      }
      await saveClubProfile(nextProfile);
      setForm(nextProfile);
      await onRefresh();
      onNotify(
        'success',
        show ? 'About section picture restored.' : 'Picture removed from the About section.',
      );
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSavingAboutSlot(null);
    }
  }

  async function handleReplaceAboutImage(
    slot: 'training' | 'kit',
    e: ChangeEvent<HTMLInputElement>,
  ) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify('error', 'Please select an image file (PNG, JPG, or WebP).');
      return;
    }
    setSavingAboutSlot(slot);
    try {
      const dataUrl = await readFileAsExactDataUrl(file);
      await saveLocalMemberPhoto('about', slot, dataUrl);
      const nextProfile: ClubProfile = {
        ...profile,
        ...form,
        showAboutTrainingImage: slot === 'training' ? true : form.showAboutTrainingImage !== false,
        showAboutKitImage: slot === 'kit' ? true : form.showAboutKitImage !== false,
      };
      await saveClubProfile(nextProfile);
      setForm(nextProfile);
      await Promise.all([onRefreshLocalAboutPhotos(), onRefresh()]);
      onNotify('success', 'About section picture updated.');
    } catch (err) {
      onNotify('error', getReadableErrorMessage(err));
    } finally {
      setSavingAboutSlot(null);
      if (slot === 'training' && aboutTrainingInputRef.current) {
        aboutTrainingInputRef.current.value = '';
      }
      if (slot === 'kit' && aboutKitInputRef.current) {
        aboutKitInputRef.current.value = '';
      }
    }
  }

  const previewCrestSrc = localCrestUrl || form.crestUrl;
  const aboutTrainingVisible = form.showAboutTrainingImage !== false;
  const aboutKitVisible = form.showAboutKitImage !== false;

  return (
    <div className="space-y-8 max-w-4xl">
      {/* Original Club Logo (Unaltered) */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Original club logo
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Upload your exact unaltered Zhar FC crest file — zero cropping, zero redrawing, zero compression.
          </p>
        </div>

        <div className="p-6 flex flex-col sm:flex-row sm:items-center gap-6">
          <div className="w-24 h-24 rounded-xl border border-slate-200 bg-white p-1.5 flex items-center justify-center shrink-0">
            <ImageWithFallback
              src={previewCrestSrc}
              alt="Current Zhar FC crest preview"
              className="w-full h-full object-contain"
              fallbackLabel="ZFC"
              variant="crest"
            />
          </div>

          <div className="space-y-3 flex-1">
            <input
              ref={logoInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handleLogoFileChange(e)}
              className="hidden"
            />
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{localCrestUrl ? 'Replace Original Logo' : 'Upload Original Logo'}</span>
              </button>
              {localCrestUrl && (
                <button
                  type="button"
                  onClick={() => void handleRemoveLocalLogo()}
                  className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors"
                >
                  Clear local upload
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 leading-relaxed">
              The regenerated placeholder crest has been removed so your identity is never altered. Direct uploads are stored pixel-exact in this browser; to show your original logo to public visitors on every device, paste a hosted image link in the <strong>Public crest image URL</strong> field below.
            </p>
          </div>
        </div>
      </section>

      {/* About Section Photos */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            About section pictures
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Remove, restore, or replace the two featured photos shown in the About section on the home page.
          </p>
        </div>

        <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          {(
            [
              {
                slot: 'training' as const,
                title: 'Club mission photo',
                visible: aboutTrainingVisible,
                preview: localAboutPhotos.training || CLUB_ASSETS.trainingSession,
                inputRef: aboutTrainingInputRef,
              },
              {
                slot: 'kit' as const,
                title: 'The Sapphire Pride kit photo',
                visible: aboutKitVisible,
                preview: localAboutPhotos.kit || CLUB_ASSETS.sapphireKit,
                inputRef: aboutKitInputRef,
              },
            ]
          ).map((item) => (
            <div
              key={item.slot}
              className="border border-slate-200 rounded-xl overflow-hidden bg-slate-50/50 flex flex-col"
            >
              <div className="aspect-[16/9] w-full bg-slate-100 overflow-hidden flex items-center justify-center">
                {item.visible ? (
                  <ImageWithFallback
                    src={item.preview}
                    alt={item.title}
                    className="w-full h-full object-cover"
                    fallbackLabel={item.title}
                  />
                ) : (
                  <p className="text-xs font-medium text-slate-400">Removed from public site</p>
                )}
              </div>
              <div className="p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{item.title}</p>
                  <span
                    className={`text-xs font-medium ${item.visible ? 'text-emerald-700' : 'text-slate-400'}`}
                  >
                    {item.visible ? 'Visible' : 'Removed'}
                  </span>
                </div>
                <input
                  ref={item.inputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleReplaceAboutImage(item.slot, e)}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={savingAboutSlot === item.slot}
                    onClick={() => item.inputRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 disabled:opacity-50 rounded-lg"
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Upload replacement</span>
                  </button>
                  {item.visible ? (
                    <button
                      type="button"
                      disabled={savingAboutSlot === item.slot}
                      onClick={() => void handleToggleAboutImage(item.slot, false)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-700 bg-red-50 hover:bg-red-100 disabled:opacity-50 rounded-lg"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Remove picture</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={savingAboutSlot === item.slot}
                      onClick={() => void handleToggleAboutImage(item.slot, true)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-50 rounded-lg"
                    >
                      Restore default
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Club Profile & Public Website */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Club profile &amp; public website
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Changes saved here publish immediately to your public Zhar FC site.
          </p>
        </div>

        <form onSubmit={handleSaveProfile} className="p-6 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">Full club name</label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.clubNameMax}
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Short name</label>
              <input
                type="text"
                required
                maxLength={VALIDATION_LIMITS.shortNameMax}
                value={form.shortName}
                onChange={(e) => setForm({ ...form, shortName: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nickname</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.nicknameMax}
                value={form.nickname}
                onChange={(e) => setForm({ ...form, nickname: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Club motto</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.mottoMax}
                value={form.motto}
                onChange={(e) => setForm({ ...form, motto: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Founded year</label>
              <input
                type="number"
                min={1850}
                max={2100}
                required
                value={form.foundedYear}
                onChange={(e) => setForm({ ...form, foundedYear: Number(e.target.value) })}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">City / region</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.cityMax}
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Home ground</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.homeGroundMax}
                value={form.homeGround}
                onChange={(e) => setForm({ ...form, homeGround: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">League / division</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.leagueMax}
                value={form.league}
                onChange={(e) => setForm({ ...form, league: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Training schedule</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.trainingScheduleMax}
                value={form.trainingSchedule}
                onChange={(e) => setForm({ ...form, trainingSchedule: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Public contact email</label>
              <input
                type="email"
                required
                maxLength={VALIDATION_LIMITS.emailMax}
                value={form.contactEmail}
                onChange={(e) => setForm({ ...form, contactEmail: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-slate-100 space-y-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Contact details &amp; social links
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Club phone</label>
                <input
                  type="tel"
                  maxLength={VALIDATION_LIMITS.phoneMax}
                  value={form.contactPhone}
                  onChange={(e) => setForm({ ...form, contactPhone: e.target.value })}
                  placeholder="+44 7700 900123"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  WhatsApp number (used for Register for Trials)
                </label>
                <input
                  type="tel"
                  maxLength={VALIDATION_LIMITS.phoneMax}
                  value={form.whatsappNumber}
                  onChange={(e) => setForm({ ...form, whatsappNumber: e.target.value })}
                  placeholder="+263 77 123 4567"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Ground / mailing address</label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.groundAddressMax}
                  value={form.groundAddress}
                  onChange={(e) => setForm({ ...form, groundAddress: e.target.value })}
                  placeholder="Street, suburb, postcode"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Office / inquiry hours</label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.officeHoursMax}
                  value={form.officeHours}
                  onChange={(e) => setForm({ ...form, officeHours: e.target.value })}
                  placeholder="Mon – Fri · 09:00 – 18:00"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Instagram URL</label>
                <input
                  type="url"
                  maxLength={VALIDATION_LIMITS.urlMax}
                  value={form.instagramUrl}
                  onChange={(e) => setForm({ ...form, instagramUrl: e.target.value })}
                  placeholder="https://instagram.com/zharfc"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Facebook URL</label>
                <input
                  type="url"
                  maxLength={VALIDATION_LIMITS.urlMax}
                  value={form.facebookUrl}
                  onChange={(e) => setForm({ ...form, facebookUrl: e.target.value })}
                  placeholder="https://facebook.com/zharfc"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">X (Twitter) URL</label>
                <input
                  type="url"
                  maxLength={VALIDATION_LIMITS.urlMax}
                  value={form.xUrl}
                  onChange={(e) => setForm({ ...form, xUrl: e.target.value })}
                  placeholder="https://x.com/zharfc"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">TikTok URL</label>
                <input
                  type="url"
                  maxLength={VALIDATION_LIMITS.urlMax}
                  value={form.tiktokUrl}
                  onChange={(e) => setForm({ ...form, tiktokUrl: e.target.value })}
                  placeholder="https://tiktok.com/@zharfc"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Hero tagline</label>
            <input
              type="text"
              maxLength={VALIDATION_LIMITS.taglineMax}
              value={form.tagline}
              onChange={(e) => setForm({ ...form, tagline: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Mission statement</label>
            <textarea
              rows={3}
              maxLength={VALIDATION_LIMITS.missionMax}
              value={form.mission}
              onChange={(e) => setForm({ ...form, mission: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Public crest image URL (optional, visible on all devices)
              </label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.crestUrlMax}
                value={form.crestUrl}
                onChange={(e) => setForm({ ...form, crestUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Trial announcement</label>
              <input
                type="text"
                maxLength={VALIDATION_LIMITS.trialBannerMax}
                value={form.trialBannerText}
                onChange={(e) => setForm({ ...form, trialBannerText: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={form.trialsOpen}
              onChange={(e) => setForm({ ...form, trialsOpen: e.target.checked })}
              className="w-4 h-4 accent-sapphire-700"
            />
            <span>Accept public trial registrations on the website</span>
          </label>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
            >
              {savingProfile ? 'Saving…' : 'Save Club Settings'}
            </button>
          </div>
        </form>
      </section>

      {/* Sponsors */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Sponsors &amp; partners
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Visible partners appear in the Sponsors section on the public site.
            </p>
          </div>
          <button
            type="button"
            onClick={openAddSponsor}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 rounded-lg whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Add Sponsor</span>
          </button>
        </div>

        {sponsors.length === 0 ? (
          <div className="p-6 text-sm text-slate-500">
            No sponsors added yet. Add founding partners as agreements are confirmed.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {sponsors.map((s) => (
              <div key={s.id} className="px-6 py-3.5 flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-medium text-slate-900">{s.name}</p>
                  <p className="text-xs text-slate-500">
                    {SPONSOR_TIER_LABELS[s.tier]}
                    {s.contribution ? ` · ${s.contribution}` : ''}
                    {` · ${s.visible ? 'Visible publicly' : 'Hidden'}`}
                  </p>
                </div>
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => openEditSponsor(s)}
                    aria-label={`Edit ${s.name}`}
                    className="p-1.5 text-slate-500 hover:text-slate-900 rounded-md hover:bg-slate-100"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteSponsor(s.id)}
                    aria-label={`Delete ${s.name}`}
                    className="p-1.5 text-slate-500 hover:text-red-700 rounded-md hover:bg-red-50"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Admin Login & Password */}
      <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center gap-2.5">
          <KeyRound className="w-4 h-4 text-sapphire-700 shrink-0" aria-hidden="true" />
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Admin login &amp; password
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Currently signed in as <strong className="text-slate-800">{adminUsername}</strong> (saved locally in this browser).
            </p>
          </div>
        </div>

        <form onSubmit={handleUpdateLogin} className="p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Admin username</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={40}
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Current password</label>
                <input
                  type="password"
                  required
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">New password (min 8 chars)</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Confirm new password</label>
                <input
                  type="password"
                  required
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={confirmNewPassword}
                  onChange={(e) => setConfirmNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="pt-1 flex justify-end">
              <button
                type="submit"
                disabled={savingLogin}
                className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
              >
                {savingLogin ? 'Updating…' : 'Update Login'}
              </button>
            </div>
          </form>
      </section>

      {/* Sponsor Modal */}
      {sponsorModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold text-slate-900">
                {editingSponsorId ? 'Edit sponsor' : 'Add sponsor'}
              </h3>
              <button
                type="button"
                onClick={() => setSponsorModalOpen(false)}
                aria-label="Close modal"
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSponsor} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Sponsor name</label>
                <input
                  type="text"
                  required
                  maxLength={VALIDATION_LIMITS.sponsorNameMax}
                  value={sponsorForm.name}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, name: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Tier</label>
                <select
                  value={sponsorForm.tier}
                  onChange={(e) =>
                    setSponsorForm({ ...sponsorForm, tier: e.target.value as SponsorTier })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                >
                  <option value="principal">Principal Partner</option>
                  <option value="kit">Kit Sponsor</option>
                  <option value="community">Community Partner</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Website URL (optional)
                </label>
                <input
                  type="url"
                  maxLength={VALIDATION_LIMITS.urlMax}
                  value={sponsorForm.websiteUrl}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, websiteUrl: e.target.value })}
                  placeholder="https://example.com"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Contribution note (optional)
                </label>
                <input
                  type="text"
                  maxLength={VALIDATION_LIMITS.contributionMax}
                  value={sponsorForm.contribution}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, contribution: e.target.value })}
                  placeholder="Home kit front sponsor"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={sponsorForm.visible}
                  onChange={(e) => setSponsorForm({ ...sponsorForm, visible: e.target.checked })}
                  className="w-4 h-4 accent-sapphire-700"
                />
                <span>Display publicly on club site</span>
              </label>

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setSponsorModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingSponsor}
                  className="px-4 py-2 text-sm font-medium text-white bg-sapphire-700 hover:bg-sapphire-800 disabled:opacity-60 rounded-lg"
                >
                  {savingSponsor ? 'Saving…' : 'Save Sponsor'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
