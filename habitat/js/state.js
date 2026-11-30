const state = {
    user: null,
    profile: null,
    currentRoute: "workspace",
    initialized: false
};

const listeners = new Set();

export function getState() {
    return { ...state };
}

export function setState(updates) {
    Object.assign(state, updates);

    const snapshot = getState();

    listeners.forEach(listener => {
        listener(snapshot);
    });

    return snapshot;
}

export function subscribe(listener) {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

export function resetState() {
    return setState({
        user: null,
        profile: null,
        currentRoute: "workspace",
        initialized: false
    });
}