import {
    useEffect,
    useState
} from "react";

import {
    Link
} from "react-router";

import {
    todayIsoDate,
    validateAdultDateOfBirth
} from "../../shared/ageGate";

import { getDisplayNameChangeStatus } from "../services/cloudGardenRepository";
import { TERMS_VERSION } from "../data/storeContact";
import Icon from "./Icon";
import { RECOVERY_PATH } from "../services/accountRecovery.js";
import { isPasswordResetEnabled, temporaryAccountSession } from "../lib/supabaseClient.js";
import { accountSessionChoiceUrl } from "../services/accountSessionMode.js";
import PasswordField from "./PasswordField";
import AccountPasswordSettings from "./AccountPasswordSettings";
import "./CloudAccountPanel.css";

function formatLastSynced(
    value
) {
    if (!value) {
        return "Not synced yet";
    }

    try {
        return `Last synced ${value.toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit"
        })}`;
    } catch {
        return "Recently synced";
    }
}

function CloudAccountPanel({
    cloudSync
}) {
    const [
        mode,
        setMode
    ] = useState(
        "signin"
    );

    const [
        displayName,
        setDisplayName
    ] = useState(
        ""
    );

    const [
        email,
        setEmail
    ] = useState(
        ""
    );

    const [
        password,
        setPassword
    ] = useState(
        ""
    );

    const [
        dateOfBirth,
        setDateOfBirth
    ] = useState(
        ""
    );

    const [
        agreedToTerms,
        setAgreedToTerms
    ] = useState(
        false
    );

    const [
        bioDraft,
        setBioDraft
    ] = useState(
        ""
    );

    const [
        zoneDraft,
        setZoneDraft
    ] = useState(
        ""
    );

    const [
        message,
        setMessage
    ] = useState(
        ""
    );

    const [
        busy,
        setBusy
    ] = useState(
        false
    );

    const [
        editingName,
        setEditingName
    ] = useState(
        false
    );

    const [
        nameDraft,
        setNameDraft
    ] = useState(
        ""
    );

    const userId = cloudSync?.user?.id;
    const profileName = cloudSync?.profile?.display_name || "";
    const [nameQuota, setNameQuota] = useState(null);
    const [quotaRevision, setQuotaRevision] = useState(0);
    const quota = nameQuota?.userId === userId &&
        nameQuota?.profileName === profileName &&
        nameQuota?.revision === quotaRevision ? nameQuota : null;
    const canChangeDisplayName = quota?.remaining > 0;

    useEffect(() => {
        if (!userId) return;

        let active = true;
        const key = { userId, profileName, revision: quotaRevision };

        getDisplayNameChangeStatus().then((status) => {
            if (active) {
                setNameQuota({ ...key, ...status });
            }
        }).catch(() => {
            if (active) {
                setNameQuota({ ...key, failed: true });
            }
        });

        return () => { active = false; };
    }, [userId, profileName, quotaRevision]);

    if (!cloudSync) {
        return null;
    }

    const quotaMessage = quota?.failed
        ? "Display name changes are unavailable right now. Your bio and growing zone can still be edited."
        : quota?.remaining === 0 && quota.next_eligible_at
            ? `No display name changes left. The next change is available ${new Date(quota.next_eligible_at).toLocaleString([], { dateStyle: "medium", timeStyle: "short" })}.`
            : quota?.remaining != null
                ? `${quota.remaining} of 2 display name changes available in the rolling 12-month window.`
                : "Checking available display name changes…";

    function handleStartEditName() {
        setNameDraft(
            profileName
        );

        setBioDraft(
            cloudSync.profile?.bio || ""
        );

        setZoneDraft(
            cloudSync.profile?.hardiness_zone || ""
        );

        setMessage(
            ""
        );

        setEditingName(
            true
        );
    }

    async function handleSaveName(
        event
    ) {
        event.preventDefault();

        setBusy(
            true
        );

        setMessage(
            ""
        );

        try {
            const displayName = nameDraft.trim();
            const nextProfile = { bio: bioDraft, hardinessZone: zoneDraft };

            if (displayName !== profileName.trim()) {
                if (!canChangeDisplayName) {
                    setMessage("Display name changes are not available right now.");
                    return;
                }

                nextProfile.displayName = displayName;
            }

            await cloudSync.updateProfile(nextProfile);

            setEditingName(
                false
            );

            setMessage(
                "Public profile saved."
            );
        } catch (error) {
            if (error?.code === "PT429") {
                setNameDraft(profileName);
                setQuotaRevision((current) => current + 1);
            }
            setMessage(error?.message || "Unable to save your public profile.");
        } finally {
            setBusy(
                false
            );
        }
    }

    async function handleSubmit(
        event
    ) {
        event.preventDefault();

        setBusy(
            true
        );

        setMessage(
            ""
        );

        try {
            if (
                mode ===
                "signup"
            ) {
                const ageError =
                    validateAdultDateOfBirth(
                        dateOfBirth
                    );

                if (ageError) {
                    setMessage(
                        ageError
                    );
                    setBusy(
                        false
                    );
                    return;
                }

                if (!agreedToTerms) {
                    setMessage(
                        "Agree to the Terms of Use and Privacy Policy to create an account."
                    );
                    setBusy(false);
                    return;
                }

                const result =
                    await cloudSync
                        .signUp({
                            displayName,
                            email,
                            password,
                            dateOfBirth,
                            termsAccepted: true,
                            termsVersion: TERMS_VERSION
                        });

                setMessage(
                    result
                        ?.session
                        ? "Account created and signed in."
                        : "Account created. Check your email to confirm it, then sign in."
                );
            } else {
                await cloudSync
                    .signIn({
                        email,
                        password
                    });

                setMessage(
                    "Signed in. Loading your garden…"
                );
            }

            setPassword(
                ""
            );
        } catch (
            error
        ) {
            setMessage(
                error?.message ||
                "Unable to complete that account request."
            );
        } finally {
            setBusy(
                false
            );
        }
    }

    async function handleSignOut() {
        setBusy(
            true
        );

        setMessage(
            ""
        );

        try {
            await cloudSync
                .signOut();

            setEditingName(
                false
            );

            setMessage(
                "Signed out."
            );
        } catch (
            error
        ) {
            setMessage(
                error?.message ||
                "Unable to sign out right now."
            );
        } finally {
            setBusy(
                false
            );
        }
    }

    async function handleSyncNow() {
        setBusy(
            true
        );

        setMessage(
            ""
        );

        try {
            const saved =
                await cloudSync
                    .saveNow();

            if (saved) {
                setMessage(
                    "Garden synced."
                );
            }
        } finally {
            setBusy(
                false
            );
        }
    }

    return (
        <section
            id="garden-cloud-account"
            className="app-settings-section cloud-account-section"
            tabIndex={-1}
            aria-labelledby="garden-cloud-account-title"
        >
            <div
                className="app-settings-section-heading"
            >
                <span>
                    <Icon
                        name="database"
                        size={18}
                    />
                </span>

                <div>
                    <strong id="garden-cloud-account-title">
                        Account & Cloud Sync
                    </strong>

                    <small>
                        Keep your garden available across devices while local saving stays active.
                    </small>
                </div>
            </div>

            {
                !cloudSync
                    .configured
                    ? (
                        <div
                            className="app-settings-reset-confirmation"
                        >
                            <span
                                className="app-settings-warning-icon"
                            >
                                <Icon
                                    name="warning"
                                    size={20}
                                />
                            </span>

                            <div>
                                <strong>
                                    Cloud sync not configured
                                </strong>

                                <p>
                                    This deployment will continue saving locally until the Supabase environment variables are added.
                                </p>
                            </div>
                        </div>
                    )
                    : cloudSync
                        .user
                        ? (
                            <>
                                <div
                                    className="app-settings-action cloud-account-status"
                                    role="status"
                                >
                                    <span
                                        className="app-settings-action-icon"
                                    >
                                        <Icon
                                            name="check"
                                            size={18}
                                        />
                                    </span>

                                    <div>
                                        <strong>
                                            {
                                                profileName ||
                                                cloudSync
                                                    .user
                                                    .email
                                            }
                                        </strong>

                                        <small>
                                            {
                                                profileName &&
                                                `${cloudSync.user.email} · `
                                            }
                                            {
                                                cloudSync
                                                    .syncMessage
                                            }
                                            {" "}
                                            {
                                                formatLastSynced(
                                                    cloudSync
                                                        .lastSyncedAt
                                                )
                                            }.
                                        </small>
                                    </div>
                                </div>

                                <p id="garden-display-name-quota" aria-live="polite">
                                    {quotaMessage} Your login email does not change.
                                </p>

                                {
                                    editingName &&
                                    (
                                        <form
                                            onSubmit={
                                                handleSaveName
                                            }
                                            className="cloud-account-form"
                                        >
                                            <label>
                                                <span>
                                                    Display name
                                                </span>

                                                <input
                                                    type="text"
                                                    value={
                                                        nameDraft
                                                    }
                                                    onChange={
                                                        (
                                                            event
                                                        ) =>
                                                            setNameDraft(
                                                                event
                                                                    .target
                                                                    .value
                                                            )
                                                    }
                                                    autoComplete="name"
                                                    maxLength={60}
                                                    disabled={!canChangeDisplayName}
                                                    aria-describedby="garden-display-name-quota"
                                                    autoFocus={canChangeDisplayName}
                                                />
                                            </label>

                                            <label>
                                                <span>
                                                    Bio
                                                </span>

                                                <input
                                                    type="text"
                                                    value={
                                                        bioDraft
                                                    }
                                                    onChange={
                                                        (
                                                            event
                                                        ) =>
                                                            setBioDraft(
                                                                event
                                                                    .target
                                                                    .value
                                                            )
                                                    }
                                                    maxLength={280}
                                                />
                                            </label>

                                            <label>
                                                <span>
                                                    Growing zone
                                                </span>

                                                <input
                                                    type="text"
                                                    value={
                                                        zoneDraft
                                                    }
                                                    onChange={
                                                        (
                                                            event
                                                        ) =>
                                                            setZoneDraft(
                                                                event
                                                                    .target
                                                                    .value
                                                            )
                                                    }
                                                    maxLength={16}
                                                    placeholder="7b"
                                                />
                                            </label>

                                            <div
                                                className="app-settings-reset-actions"
                                            >
                                                <button
                                                    type="submit"
                                                    className="app-settings-cancel-button"
                                                    disabled={
                                                        busy
                                                    }
                                                >
                                                    {
                                                        busy
                                                            ? "Saving…"
                                                            : "Save Profile"
                                                    }
                                                </button>

                                                <button
                                                    type="button"
                                                    className="app-settings-cancel-button"
                                                    onClick={
                                                        () =>
                                                            setEditingName(
                                                                false
                                                            )
                                                    }
                                                    disabled={
                                                        busy
                                                    }
                                                >
                                                    Cancel
                                                </button>
                                            </div>
                                        </form>
                                    )
                                }

                                {
                                    cloudSync.syncStatus !== "checking" &&
                                    cloudSync.syncStatus !== "loading" &&
                                    !cloudSync.profile?.date_of_birth &&
                                    (
                                        <form
                                            className="cloud-account-form"
                                            onSubmit={
                                                async (event) => {
                                                    event.preventDefault();

                                                    const ageError =
                                                        validateAdultDateOfBirth(
                                                            dateOfBirth
                                                        );

                                                    if (ageError) {
                                                        setMessage(ageError);
                                                        return;
                                                    }

                                                    setBusy(true);

                                                    try {
                                                        await cloudSync.updateProfile({
                                                            dateOfBirth
                                                        });
                                                        setMessage(
                                                            "Age confirmed. You can use the feed and plant tools."
                                                        );
                                                    } catch (error) {
                                                        setMessage(
                                                            error?.message ||
                                                            "Could not save your date of birth."
                                                        );
                                                    } finally {
                                                        setBusy(false);
                                                    }
                                                }
                                            }
                                        >
                                            <strong>
                                                Confirm you are 18 or older
                                            </strong>
                                            <label>
                                                <span>
                                                    Date of birth
                                                </span>
                                                <input
                                                    type="date"
                                                    value={dateOfBirth}
                                                    onChange={
                                                        (event) =>
                                                            setDateOfBirth(
                                                                event.target.value
                                                            )
                                                    }
                                                    autoComplete="bday"
                                                    min="1900-01-01"
                                                    max={todayIsoDate()}
                                                    required
                                                />
                                            </label>
                                            <button
                                                type="submit"
                                                className="app-settings-cancel-button"
                                                disabled={busy}
                                            >
                                                Save birthday
                                            </button>
                                        </form>
                                    )
                                }

                                {
                                    cloudSync.profile?.id &&
                                    (
                                        <Link
                                            to={`/people/${cloudSync.profile.id}`}
                                            onClick={() => {
                                                window.dispatchEvent(
                                                    new CustomEvent(
                                                        "garden-close-settings"
                                                    )
                                                );
                                            }}
                                        >
                                            View public profile
                                        </Link>
                                    )
                                }

                                {cloudSync.profile?.id === cloudSync.user.id && (
                                    <p>
                                        <Link to={`/people/${cloudSync.user.id}?design=1`}
                                            onClick={() => window.dispatchEvent(new CustomEvent("garden-close-settings"))}>
                                            Design your page
                                        </Link>
                                        <br />
                                        <small>Change your theme, banner, layout, and music.</small>
                                    </p>
                                )}

                                <AccountPasswordSettings key={cloudSync.user.id} accountId={cloudSync.user.id} />

                                <div
                                    className="app-settings-reset-actions"
                                >
                                    {
                                        !editingName &&
                                        (
                                            <button
                                                type="button"
                                                className="app-settings-cancel-button"
                                                onClick={
                                                    handleStartEditName
                                                }
                                                disabled={
                                                    busy
                                                }
                                            >
                                                {
                                                    profileName
                                                        ? "Edit Profile"
                                                        : "Add Profile"
                                                }
                                            </button>
                                        )
                                    }

                                    <button
                                        type="button"
                                        className="app-settings-cancel-button"
                                        onClick={
                                            handleSyncNow
                                        }
                                        disabled={
                                            busy
                                        }
                                    >
                                        {
                                            cloudSync
                                                .syncStatus ===
                                            "saving"
                                                ? "Saving…"
                                                : "Sync Now"
                                        }
                                    </button>

                                    <button
                                        type="button"
                                        className="app-settings-cancel-button"
                                        onClick={
                                            handleSignOut
                                        }
                                        disabled={
                                            busy
                                        }
                                    >
                                        Sign Out
                                    </button>
                                </div>

                                <p>
                                    <Link
                                        to="/account/delete"
                                        onClick={() => window.dispatchEvent(new CustomEvent("garden-close-settings"))}
                                    >
                                        Delete account
                                    </Link>
                                    <br />
                                    <small>Permanently remove this account and its stored garden and community data.</small>
                                </p>
                            </>
                        )
                        : (
                            <form
                                onSubmit={
                                    handleSubmit
                                }
                                className="cloud-account-form"
                            >
                                <div>
                                    <strong>
                                        {
                                            mode ===
                                            "signup"
                                                ? "Create an account"
                                                : "Sign in"
                                        }
                                    </strong>

                                    <p>
                                        {
                                            cloudSync
                                                .syncMessage
                                        }
                                    </p>
                                    <p>
                                        An account is optional for planning. Adults 18 and older can create one to sync gardens and use the Feed.
                                    </p>
                                    {mode === "signin" && (
                                        <>
                                            <p>An existing account opens its cloud garden. If you have a draft here, sign out later to return to it.</p>
                                            <fieldset className="cloud-account-session-choice">
                                                <legend>Sign-in on this device</legend>
                                                <p>{temporaryAccountSession
                                                    ? "Temporary sign-in is on. Reloading or closing this page ends this sign-in."
                                                    : "Keep me signed in is on. You can return without entering your password again while the session is valid."}</p>
                                                <a href={accountSessionChoiceUrl(window.location, !temporaryAccountSession)} aria-disabled={busy}
                                                    onClick={event => { if (busy) event.preventDefault(); }}>
                                                    {temporaryAccountSession ? "Use Keep me signed in" : "Use temporary sign-in instead"}
                                                </a>
                                                {!temporaryAccountSession && <small>On a shared device, use temporary sign-in and sign out before leaving.</small>}
                                            </fieldset>
                                        </>
                                    )}
                                </div>

                                {
                                    mode ===
                                        "signup" &&
                                    (
                                        <label>
                                            <span>
                                                Display name
                                            </span>

                                            <input
                                                type="text"
                                                value={
                                                    displayName
                                                }
                                                onChange={
                                                    (
                                                        event
                                                    ) =>
                                                        setDisplayName(
                                                            event
                                                                .target
                                                                .value
                                                        )
                                                }
                                                autoComplete="name"
                                            />
                                        </label>
                                    )
                                }

                                {
                                    mode ===
                                        "signup" &&
                                    (
                                        <label>
                                            <span>
                                                Date of birth
                                            </span>

                                            <input
                                                type="date"
                                                value={
                                                    dateOfBirth
                                                }
                                                onChange={
                                                    (
                                                        event
                                                    ) =>
                                                        setDateOfBirth(
                                                            event
                                                                .target
                                                                .value
                                                        )
                                                }
                                                autoComplete="bday"
                                                min="1900-01-01"
                                                max={
                                                    todayIsoDate()
                                                }
                                                required
                                            />

                                            <small>
                                                You must be 18 or older to create an account.
                                            </small>
                                        </label>
                                    )
                                }

                                {
                                    mode === "signup" && (
                                        <label className="cloud-account-terms">
                                            <input
                                                type="checkbox"
                                                checked={agreedToTerms}
                                                onChange={(event) => setAgreedToTerms(event.target.checked)}
                                            />
                                            <span>
                                                I am 18 or older and agree to the{" "}
                                                <Link to="/terms">Terms of Use</Link>
                                                {" "}and{" "}
                                                <Link to="/privacy">Privacy Policy</Link>.
                                            </span>
                                        </label>
                                    )
                                }

                                <label>
                                    <span>
                                        Email
                                    </span>

                                    <input
                                        type="email"
                                        value={
                                            email
                                        }
                                        onChange={
                                            (
                                                event
                                            ) =>
                                                setEmail(
                                                    event
                                                        .target
                                                        .value
                                                )
                                        }
                                        autoComplete={mode === "signin" ? "username" : "email"}
                                        required
                                    />
                                </label>

                                <PasswordField
                                    key={mode}
                                    label="Password"
                                    value={password}
                                    onChange={(event) => setPassword(event.target.value)}
                                    autoComplete={mode === "signup" ? "new-password" : "current-password"}
                                    minLength={6}
                                    required
                                />

                                <div
                                    className="app-settings-reset-actions"
                                >
                                    <button
                                        type="submit"
                                        className="app-settings-cancel-button"
                                        disabled={
                                            busy
                                        }
                                    >
                                        {
                                            busy
                                                ? "Working…"
                                                : mode ===
                                                    "signup"
                                                    ? "Create Account"
                                                    : "Sign In"
                                        }
                                    </button>

                                    <button
                                        type="button"
                                        className="app-settings-cancel-button"
                                        onClick={
                                            () => {
                                                setMode(
                                                    (
                                                        current
                                                    ) =>
                                                        current ===
                                                        "signin"
                                                            ? "signup"
                                                            : "signin"
                                                );

                                                setMessage(
                                                    ""
                                                );
                                            }
                                        }
                                        disabled={
                                            busy
                                        }
                                    >
                                        {
                                            mode ===
                                            "signin"
                                                ? "Create Account"
                                                : "Use Sign In"
                                        }
                                    </button>
                                </div>
                                {mode === "signin" && (
                                    <div className="cloud-account-recovery-links">
                                        {isPasswordResetEnabled && <a href={RECOVERY_PATH}>Forgot your password?</a>}
                                        <a href={`${RECOVERY_PATH}?help=email`}>Forgot your sign-in email?</a>
                                    </div>
                                )}
                            </form>
                        )
            }

            {
                message &&
                (
                    <p
                        className="app-settings-inline-message"
                        role="status"
                        aria-live="polite"
                    >
                        {
                            message
                        }
                    </p>
                )
            }
        </section>
    );
}

export default CloudAccountPanel;
