import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router";
import {
    adjacentGardenTourStep,
    GARDEN_TOUR_OPEN_EVENT,
    gardenTourSteps,
    hasSeenGardenTour,
    rememberGardenTour,
    shouldOfferGardenTour
} from "../utils/gardenTour.js";
import "./GardenOnboarding.css";

function getStorage() {
    try {
        return typeof window === "undefined" ? undefined : window.localStorage;
    } catch {
        return undefined;
    }
}

export default function GardenOnboarding() {
    const location = useLocation();
    const navigate = useNavigate();
    const dialogRef = useRef(null);
    const headingRef = useRef(null);
    const returnFocusRef = useRef(null);
    const [hasSeen, setHasSeen] = useState(() => hasSeenGardenTour(getStorage()));
    const [isOpen, setIsOpen] = useState(false);
    const [currentStep, setCurrentStep] = useState(0);
    const step = gardenTourSteps[currentStep];
    const isLastStep = currentStep === gardenTourSteps.length - 1;

    function openTour() {
        returnFocusRef.current = document.activeElement;
        setCurrentStep(0);
        setIsOpen(true);
    }

    function dismissTour({ restoreFocus = true } = {}) {
        rememberGardenTour(getStorage());
        setHasSeen(true);
        setIsOpen(false);
        if (dialogRef.current?.open) dialogRef.current.close();

        if (restoreFocus) {
            const previous = returnFocusRef.current;
            window.requestAnimationFrame(() => {
                const fallback = document.getElementById("main-content");
                const target = previous?.isConnected && !previous.closest("[hidden]") &&
                    previous !== document.body ? previous : fallback;
                target?.focus({ preventScroll: true });
                if (target !== fallback && document.activeElement !== target) fallback?.focus({ preventScroll: true });
            });
        }
    }

    useEffect(() => {
        window.addEventListener(GARDEN_TOUR_OPEN_EVENT, openTour);
        return () => window.removeEventListener(GARDEN_TOUR_OPEN_EVENT, openTour);
    }, []);

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!isOpen || !dialog) return;
        if (!dialog.open) dialog.showModal();
        headingRef.current?.focus();
        dialog.scrollTop = 0;
    }, [isOpen, currentStep]);

    return (
        <>
            {shouldOfferGardenTour({ pathname: location.pathname, hasSeen, isOpen }) && (
                <aside className="garden-tour-invite" aria-label="Getting started">
                    <div>
                        <strong>New to My Garden Builder?</strong>
                        <p>Take a quick tour from measuring your space to making a shopping list. No account needed.</p>
                    </div>
                    <div className="garden-tour-invite-actions">
                        <button type="button" className="garden-tour-primary" onClick={openTour}>Take the tour</button>
                        <button type="button" className="garden-tour-secondary" onClick={() => dismissTour()}>Not now</button>
                    </div>
                </aside>
            )}
            <dialog
                ref={dialogRef}
                className="garden-tour-dialog"
                aria-labelledby="garden-tour-title"
                aria-describedby="garden-tour-description"
                onCancel={(event) => {
                    event.preventDefault();
                    dismissTour();
                }}
            >
                <div className="garden-tour-top">
                    <span className="garden-tour-step-count">Step {currentStep + 1} of {gardenTourSteps.length}</span>
                    <button type="button" className="garden-tour-secondary" onClick={() => dismissTour()}>Skip tour</button>
                </div>
                <div className="garden-tour-content">
                    <span className="garden-tour-icon" aria-hidden="true">{step.icon}</span>
                    <p className="garden-tour-kicker">{step.eyebrow}</p>
                    <h2 id="garden-tour-title" ref={headingRef} tabIndex={-1}>{step.title}</h2>
                    <p id="garden-tour-description">{step.description}</p>
                    <p className="garden-tour-tip">{step.tip}</p>
                </div>
                <div className="garden-tour-progress" aria-hidden="true">
                    {gardenTourSteps.map(({ id }, index) => (
                        <span key={id} className={index <= currentStep ? "filled" : ""} />
                    ))}
                </div>
                <div className="garden-tour-controls">
                    {currentStep > 0 && (
                        <button type="button" className="garden-tour-secondary"
                            onClick={() => setCurrentStep((index) => adjacentGardenTourStep(index, -1))}>Back</button>
                    )}
                    <button type="button" className="garden-tour-primary" onClick={() => {
                        if (isLastStep) {
                            dismissTour({ restoreFocus: location.pathname === "/designer" });
                            if (location.pathname !== "/designer") navigate("/designer");
                        } else {
                            setCurrentStep((index) => adjacentGardenTourStep(index, 1));
                        }
                    }}>
                        {isLastStep ? "Open Garden Designer" : "Next"}
                    </button>
                </div>
            </dialog>
        </>
    );
}
