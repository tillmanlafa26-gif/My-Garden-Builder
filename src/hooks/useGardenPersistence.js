import {
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from "react";

import {
    hasSupabaseConfig
} from "../lib/supabaseClient";

import {
    createGarden,
    getActiveGarden,
    getCurrentSession,
    getProfile,
    listGardens,
    loadGardenSnapshot,
    migrateLegacyGardenToDatabase,
    saveGardenSnapshot,
    setActiveGarden,
    signInWithEmail,
    signOut as signOutFromSupabase,
    signUpWithEmail,
    subscribeToAuthChanges,
    updateProfile as updateProfileInSupabase
} from "../services/cloudGardenRepository";

import {
    backUpGuestDraft,
    clearGuestDraftBackup,
    readGuestDraftBackup
} from "../utils/guestDraftBackup";

import {
    attachStoredSpacePhoto,
    syncGardenSpacePhoto,
    withSpacePhoto
} from "../services/gardenPhotoSync";

const AUTOSAVE_DELAY_MS = 1600;

function stripImageDataUrls(
    value
) {
    if (
        Array.isArray(
            value
        )
    ) {
        return value.map(
            stripImageDataUrls
        );
    }

    if (
        !value ||
        typeof value !==
            "object"
    ) {
        return value;
    }

    return Object.fromEntries(
        Object.entries(
            value
        )
            .filter(
                ([
                    key,
                    childValue
                ]) => {
                    if (
                        key ===
                            "dataUrl" &&
                        typeof childValue ===
                            "string"
                    ) {
                        return false;
                    }

                    if (
                        typeof childValue ===
                            "string" &&
                        childValue.startsWith(
                            "data:image/"
                        )
                    ) {
                        return false;
                    }

                    return true;
                }
            )
            .map(
                ([
                    key,
                    childValue
                ]) => [
                    key,
                    stripImageDataUrls(
                        childValue
                    )
                ]
            )
    );
}

function deriveDesignCollections(
    gardenProfile
) {
    const designSpace =
        gardenProfile
            ?.designSpace ??
        {};

    const defaultSpace =
        gardenProfile
            ? [
                {
                    id:
                        "primary-space",
                    spaceType:
                        designSpace
                            .spaceType ||
                        gardenProfile
                            .type ||
                        null,
                    measurementMethod:
                        designSpace
                            .spacePhoto
                            ? "camera"
                            : "manual",
                    length:
                        designSpace
                            .length ??
                        null,
                    width:
                        designSpace
                            .width ??
                        null,
                    height:
                        designSpace
                            .height ??
                        null,
                    area:
                        Number(
                            designSpace
                                .length
                        ) >
                            0 &&
                        Number(
                            designSpace
                                .width
                        ) >
                            0
                            ? Number(
                                designSpace
                                    .length
                            ) *
                              Number(
                                  designSpace
                                      .width
                              )
                            : null,
                    unit:
                        designSpace
                            .unit ||
                        "ft"
                }
            ]
            : [];

    return {
        gardenSpaces:
            Array.isArray(
                designSpace
                    .spaces
            ) &&
            designSpace
                .spaces
                .length
                ? designSpace
                    .spaces
                : defaultSpace,
        gardenFeatures:
            Array.isArray(
                designSpace
                    .features
            )
                ? designSpace
                    .features
                : [],
        gardenMaterials:
            Array.isArray(
                designSpace
                    .materials
            )
                ? designSpace
                    .materials
                : (
                    designSpace
                        .materials
                        ?.materials ||
                    designSpace
                        .indoorMaterials
                        ?.materials ||
                    []
                ),
        buildSteps:
            Array.isArray(
                designSpace
                    .buildSteps
            )
                ? designSpace
                    .buildSteps
                : (
                    designSpace
                        .buildPlan
                        ?.stages ||
                    designSpace
                        .indoorBuildPlan
                        ?.stages ||
                    []
                )
    };
}

function preserveLocalPhoto(
    cloudProfile,
    localProfile
) {
    const localPhoto =
        localProfile
            ?.designSpace
            ?.spacePhoto;

    if (
        !localPhoto
            ?.dataUrl ||
        cloudProfile
            ?.designSpace
            ?.spacePhoto
            ?.dataUrl
    ) {
        return cloudProfile;
    }

    return {
        ...cloudProfile,
        designSpace: {
            ...(
                cloudProfile
                    ?.designSpace ??
                {}
            ),
            spacePhoto: {
                ...(
                    cloudProfile
                        ?.designSpace
                        ?.spacePhoto ??
                    {}
                ),
                ...localPhoto
            }
        }
    };
}

export default function useGardenPersistence({
    tasks,
    setTasks,
    gardenProfile,
    setGardenProfile,
    ownedSupplies,
    setOwnedSupplies,
    gardenPlants,
    setGardenPlants,
    calendarEvents,
    setCalendarEvents,
    wateringRecords,
    setWateringRecords,
    journalEntries,
    setJournalEntries
}) {
    const [
        session,
        setSession
    ] = useState(
        null
    );

    const [
        activeGardenId,
        setActiveGardenId
    ] = useState(
        null
    );

    const [
        syncStatus,
        setSyncStatus
    ] = useState(
        hasSupabaseConfig
            ? "checking"
            : "local-only"
    );

    const [
        syncMessage,
        setSyncMessage
    ] = useState(
        hasSupabaseConfig
            ? "Checking cloud account…"
            : "Cloud sync is not configured. Your garden is still saved in this browser."
    );

    const [
        lastSyncedAt,
        setLastSyncedAt
    ] = useState(
        null
    );

    const [
        profile,
        setProfile
    ] = useState(
        null
    );

    const userId =
        session?.user?.id ??
        null;

    const hydrationRef =
        useRef(
            false
        );

    const readyForAutosaveRef =
        useRef(
            false
        );

    const snapshotRef =
        useRef(
            null
        );

    const profileRef =
        useRef(
            gardenProfile
        );

    const autosaveTimerRef =
        useRef(
            null
        );

    const loadSequenceRef =
        useRef(
            0
        );

    const guestSignInRef = useRef(false);

    const currentSnapshot =
        useMemo(
            () => {
                const cleanProfile =
                    stripImageDataUrls(
                        gardenProfile
                    );

                const collections =
                    deriveDesignCollections(
                        cleanProfile
                    );

                return {
                    name:
                        cleanProfile
                            ?.name ||
                        "My Garden",
                    environment:
                        cleanProfile
                            ?.environment ||
                        null,
                    gardenType:
                        cleanProfile
                            ?.type ||
                        null,
                    gardenProfile:
                        cleanProfile,
                    designData:
                        cleanProfile
                            ?.designSpace ??
                        {},
                    gardenPlants,
                    gardenTasks:
                        tasks,
                    ownedSupplies,
                    wateringRecords,
                    calendarEvents,
                    journalEntries,
                    ...collections
                };
            },
            [
                calendarEvents,
                gardenPlants,
                gardenProfile,
                journalEntries,
                ownedSupplies,
                tasks,
                wateringRecords
            ]
        );

    useEffect(
        () => {
            snapshotRef
                .current =
                currentSnapshot;

            profileRef
                .current =
                gardenProfile;
        },
        [
            currentSnapshot,
            gardenProfile
        ]
    );

    const hydrateFromSnapshot =
        useCallback(
            (
                snapshot,
                keepCurrentPhoto = true
            ) => {
                if (
                    !snapshot
                ) {
                    return;
                }

                hydrationRef
                    .current =
                    true;

                readyForAutosaveRef
                    .current =
                    false;

                const loadedProfile =
                    snapshot.gardenProfile ??
                    snapshot.garden?.profile_data ??
                    null;

                const nextProfile = keepCurrentPhoto
                    ? preserveLocalPhoto(loadedProfile, profileRef.current)
                    : loadedProfile;

                setGardenProfile(
                    nextProfile
                );

                setGardenPlants(
                    snapshot
                        .gardenPlants ??
                    []
                );

                setTasks(
                    snapshot
                        .gardenTasks ??
                    []
                );

                setOwnedSupplies(
                    snapshot
                        .ownedSupplies ??
                    []
                );

                setWateringRecords(
                    snapshot
                        .wateringRecords ??
                    []
                );

                setCalendarEvents(
                    snapshot
                        .calendarEvents ??
                    []
                );

                setJournalEntries(
                    snapshot
                        .journalEntries ??
                    []
                );

                window.setTimeout(
                    () => {
                        hydrationRef
                            .current =
                            false;

                        readyForAutosaveRef
                            .current =
                            true;
                    },
                    0
                );
            },
            [
                setCalendarEvents,
                setGardenPlants,
                setGardenProfile,
                setJournalEntries,
                setOwnedSupplies,
                setTasks,
                setWateringRecords
            ]
        );

    const loadForSession =
        useCallback(
            async (
                nextSession
            ) => {
                const sequence =
                    loadSequenceRef
                        .current +
                    1;

                loadSequenceRef
                    .current =
                    sequence;

                if (
                    !nextSession
                        ?.user
                ) {
                    setActiveGardenId(
                        null
                    );

                    readyForAutosaveRef
                        .current =
                        false;

                    setSyncStatus(
                        "local-only"
                    );

                    setSyncMessage(
                        "Signed out. Garden changes continue saving in this browser."
                    );

                    return;
                }

                setSyncStatus(
                    "loading"
                );

                setSyncMessage(
                    "Loading your saved garden…"
                );

                try {
                    let importedGuestDraft = false;
                    let garden =
                        await getActiveGarden();

                    if (
                        !garden
                    ) {
                        const gardens =
                            await listGardens();

                        if (
                            gardens
                                .length
                        ) {
                            garden =
                                await setActiveGarden(
                                    gardens[
                                        0
                                    ].id
                                );
                        } else {
                            importedGuestDraft = true;
                            garden =
                                await migrateLegacyGardenToDatabase(
                                    snapshotRef
                                        .current
                                );
                        }
                    }

                    if (
                        sequence !==
                        loadSequenceRef
                            .current
                    ) {
                        return;
                    }

                    setActiveGardenId(
                        garden.id
                    );

                    let snapshot =
                        await loadGardenSnapshot(
                            garden.id
                        );

                    try {
                        snapshot = {
                            ...snapshot,
                            gardenProfile:
                                await attachStoredSpacePhoto(
                                    garden.id,
                                    snapshot.gardenProfile
                                )
                        };
                    } catch (
                        photoError
                    ) {
                        console.error(
                            "Unable to download the garden photo:",
                            photoError
                        );
                    }

                    if (
                        sequence !==
                        loadSequenceRef
                            .current
                    ) {
                        return;
                    }

                    const keepCurrentPhoto = !guestSignInRef.current || importedGuestDraft;
                    hydrateFromSnapshot(snapshot, keepCurrentPhoto);
                    const hasGuestBackup = guestSignInRef.current && !importedGuestDraft;
                    guestSignInRef.current = false;

                    setSyncStatus(
                        "saved"
                    );

                    setSyncMessage(
                        hasGuestBackup
                            ? "Cloud garden loaded. Sign out to return to your draft on this device."
                            : "Cloud garden loaded and ready to sync."
                    );

                    setLastSyncedAt(
                        new Date()
                    );
                } catch (
                    error
                ) {
                    console.error(
                        "Unable to load cloud garden:",
                        error
                    );

                    readyForAutosaveRef
                        .current =
                        false;

                    setSyncStatus(
                        "error"
                    );

                    setSyncMessage(
                        "Cloud sync is unavailable right now. Your browser copy remains safe."
                    );
                }
            },
            [
                hydrateFromSnapshot
            ]
        );

    useEffect(
        () => {
            if (
                !hasSupabaseConfig
            ) {
                return undefined;
            }

            let cancelled =
                false;

            getCurrentSession()
                .then(
                    (
                        initialSession
                    ) => {
                        if (
                            cancelled
                        ) {
                            return;
                        }

                        setSession(
                            initialSession
                        );

                        return loadForSession(
                            initialSession
                        );
                    }
                )
                .catch(
                    (
                        error
                    ) => {
                        console.error(
                            "Unable to restore Supabase session:",
                            error
                        );

                        setSyncStatus(
                            "error"
                        );

                        setSyncMessage(
                            "Cloud sign-in could not be restored. Local saving is still active."
                        );
                    }
                );

            const unsubscribe =
                subscribeToAuthChanges(
                    ({
                        session:
                            nextSession
                    }) => {
                        if (
                            cancelled
                        ) {
                            return;
                        }

                        setSession(
                            nextSession
                        );

                        loadForSession(
                            nextSession
                        );
                    }
                );

            return () => {
                cancelled =
                    true;

                unsubscribe();
            };
        },
        [
            loadForSession
        ]
    );

    useEffect(
        () => {
            if (
                !userId
            ) {
                return undefined;
            }

            let cancelled =
                false;

            getProfile()
                .then(
                    (
                        nextProfile
                    ) => {
                        if (
                            !cancelled
                        ) {
                            setProfile(
                                nextProfile
                            );
                        }
                    }
                )
                .catch(
                    (
                        error
                    ) => {
                        console.error(
                            "Unable to load profile:",
                            error
                        );
                    }
                );

            return () => {
                cancelled =
                    true;
            };
        },
        [
            userId
        ]
    );

    const updateProfile =
        useCallback(
            async (
                changes
            ) => {
                const savedProfile =
                    await updateProfileInSupabase(
                        changes
                    );

                setProfile(
                    savedProfile
                );

                return savedProfile;
            },
            []
        );

    const reloadProfile =
        useCallback(
            async () => {
                if (!userId) {
                    return null;
                }

                const nextProfile = await getProfile();
                setProfile(nextProfile);
                return nextProfile;
            },
            [userId]
        );

    const saveNow =
        useCallback(
            async () => {
                if (
                    !hasSupabaseConfig
                ) {
                    setSyncStatus(
                        "local-only"
                    );

                    setSyncMessage(
                        "Cloud sync is not configured. This garden is saved locally."
                    );

                    return null;
                }

                if (
                    !session
                        ?.user
                ) {
                    setSyncStatus(
                        "local-only"
                    );

                    setSyncMessage(
                        "Sign in to sync this garden across devices."
                    );

                    return null;
                }

                setSyncStatus(
                    "saving"
                );

                setSyncMessage(
                    "Saving garden to the cloud…"
                );

                try {
                    let gardenId =
                        activeGardenId;

                    if (
                        !gardenId
                    ) {
                        const garden =
                            await createGarden({
                                name:
                                    currentSnapshot
                                        .name,
                                environment:
                                    currentSnapshot
                                        .environment,
                                gardenType:
                                    currentSnapshot
                                        .gardenType,
                                profileData:
                                    currentSnapshot
                                        .gardenProfile ??
                                    {},
                                designData:
                                    currentSnapshot
                                        .designData ??
                                    {},
                                makeActive:
                                    true
                            });

                        gardenId =
                            garden.id;

                        setActiveGardenId(
                            gardenId
                        );
                    }

                    let snapshotToSave =
                        currentSnapshot;

                    try {
                        const photoSync =
                            await syncGardenSpacePhoto({
                                gardenId,
                                gardenProfile:
                                    profileRef.current
                            });

                        if (photoSync) {
                            const nextProfile =
                                withSpacePhoto(
                                    currentSnapshot.gardenProfile,
                                    photoSync.cloudFields
                                );

                            snapshotToSave = {
                                ...currentSnapshot,
                                gardenProfile:
                                    nextProfile,
                                designData:
                                    nextProfile
                                        ?.designSpace ??
                                    currentSnapshot.designData
                            };

                            setGardenProfile(
                                (current) =>
                                    withSpacePhoto(
                                        current,
                                        photoSync.localFields
                                    )
                            );
                        }
                    } catch (
                        photoError
                    ) {
                        console.error(
                            "Unable to upload the garden photo:",
                            photoError
                        );
                    }

                    const saved =
                        await saveGardenSnapshot(
                            gardenId,
                            snapshotToSave
                        );

                    setSyncStatus(
                        "saved"
                    );

                    setSyncMessage(
                        "Garden saved to the cloud."
                    );

                    setLastSyncedAt(
                        new Date()
                    );

                    return saved;
                } catch (
                    error
                ) {
                    console.error(
                        "Unable to save cloud garden:",
                        error
                    );

                    setSyncStatus(
                        "error"
                    );

                    setSyncMessage(
                        "Cloud save failed. Your latest changes are still saved in this browser."
                    );

                    return null;
                }
            },
            [
                activeGardenId,
                currentSnapshot,
                session,
                setGardenProfile
            ]
        );

    useEffect(
        () => {
            if (
                !hasSupabaseConfig ||
                !session?.user ||
                !activeGardenId ||
                hydrationRef
                    .current ||
                !readyForAutosaveRef
                    .current
            ) {
                return undefined;
            }

            window.clearTimeout(
                autosaveTimerRef
                    .current
            );

            setSyncStatus(
                "pending"
            );

            setSyncMessage(
                "Changes saved locally. Cloud sync pending…"
            );

            autosaveTimerRef
                .current =
                window.setTimeout(
                    () => {
                        saveNow();
                    },
                    AUTOSAVE_DELAY_MS
                );

            return () => {
                window.clearTimeout(
                    autosaveTimerRef
                        .current
                );
            };
        },
        [
            activeGardenId,
            currentSnapshot,
            saveNow,
            session
        ]
    );

    const signIn =
        useCallback(
            async (
                credentials
            ) => {
                setSyncStatus(
                    "loading"
                );

                setSyncMessage(
                    "Signing in…"
                );

                const draft = profileRef.current;
                if (draft?.designSpace) {
                    guestSignInRef.current = backUpGuestDraft(snapshotRef.current, draft);
                    if (!guestSignInRef.current) {
                        const message = "Sign-in paused because this browser could not keep a recovery copy of your local draft.";
                        setSyncStatus("local-only");
                        setSyncMessage(message);
                        throw new Error(message);
                    }
                }

                try {
                    return await signInWithEmail(credentials);
                } catch (error) {
                    if (guestSignInRef.current) {
                        clearGuestDraftBackup();
                        guestSignInRef.current = false;
                    }
                    setSyncStatus("local-only");
                    setSyncMessage("Sign-in didn’t complete. Your garden is still saved on this device.");
                    throw error;
                }
            },
            []
        );

    const signUp =
        useCallback(
            async (
                details
            ) => {
                setSyncStatus(
                    "loading"
                );

                setSyncMessage(
                    "Creating your account…"
                );

                let result;
                try {
                    result = await signUpWithEmail(details);
                } catch (error) {
                    setSyncStatus("local-only");
                    setSyncMessage("Sign-up didn’t complete. Your garden is still saved on this device.");
                    throw error;
                }

                if (
                    !result
                        .session
                ) {
                    setSyncStatus(
                        "local-only"
                    );

                    setSyncMessage(
                        "Account created. Check your email to confirm it, then sign in to sync."
                    );
                }

                return result;
            },
            []
        );

    const signOut =
        useCallback(
            async () => {
                await signOutFromSupabase();
                const guestDraft = readGuestDraftBackup();
                if (guestDraft) {
                    hydrateFromSnapshot(guestDraft, false);
                    clearGuestDraftBackup();
                }
                guestSignInRef.current = false;

                setSession(
                    null
                );

                setActiveGardenId(
                    null
                );

                readyForAutosaveRef
                    .current =
                    false;

                setSyncStatus(
                    "local-only"
                );

                setSyncMessage(
                    guestDraft
                        ? "Signed out. Your draft on this device has been restored."
                        : "Signed out. Your local garden remains on this device."
                );
            },
            [hydrateFromSnapshot]
        );

    return {
        configured:
            hasSupabaseConfig,
        session,
        user:
            session?.user ??
            null,
        // Only expose a profile that belongs to the signed-in user, so a
        // previous account's profile never shows after switching or signing out.
        profile:
            userId &&
            profile?.id ===
            userId
                ? profile
                : null,
        updateProfile,
        reloadProfile,
        activeGardenId,
        syncStatus,
        syncMessage,
        lastSyncedAt,
        saveNow,
        signIn,
        signUp,
        signOut
    };
}
