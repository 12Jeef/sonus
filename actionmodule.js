class Action {
    #module;

    #isStarted;
    #resolveCode;

    #canStartFunction;
    #programFunction;

    #preFunction;
    #postFunction;

    constructor(module=null) {
        this.#isStarted = false;
        this.#resolveCode = "§§§NOTRESOLVED§§§";

        if (module instanceof ActionModule) module.queueAction(this);

        this.canStartFunction = null;
        this.programFunction = null;

        this.preFunction = null;
        this.postFunction = null;
    }

    get module() { return this.#module; }
    set module(v) {
        if (this.hasModule()) return;
        v = (v instanceof ActionModule) ? v : null;
        this.#module = v;
    }
    hasModule() { return this.module instanceof ActionModule; }

    get isStarted() { return this.#isStarted; }
    get resolveCode() { return this.#resolveCode; }
    get isResolved() { return this.resolveCode != "§§§NOTRESOLVED§§§"; }

    get inProgress() { return this.isStarted && !this.isResolved; }

    get canStartFunction() { return this.#canStartFunction; }
    set canStartFunction(v) {
        if (this.isStarted || this.isResolved) return;
        if (typeof(v) != "function") v = () => true;
        if (v.constructor.name != "AsyncFunction") {
            let syncv = v;
            v = async () => syncv();
        }
        if (this.canStartFunction == v) return;
        this.#canStartFunction = v;
    }
    async canStart() { return await this.canStartFunction() && this.hasModule(); }

    get programFunction() { return this.#programFunction; }
    set programFunction(v) {
        if (this.isStarted || this.isResolved) return;
        if (typeof(v) != "function") v = async () => {};
        if (v.constructor.name != "AsyncFunction") {
            let syncv = v;
            v = async () => syncv();
        }
        if (this.programFunction == v) return;
        this.#programFunction = v;
    }

    get preFunction() { return this.#preFunction; }
    set preFunction(v) {
        if (this.isStarted || this.isResolved) return;
        if (typeof(v) != "function") v = () => {};
        if (this.preFunction == v) return;
        this.#preFunction = v;
    }
    get postFunction() { return this.#postFunction; }
    set postFunction(v) {
        if (this.isStarted || this.isResolved) return;
        if (typeof(v) != "function") v = () => {};
        if (this.postFunction == v) return;
        this.#postFunction = v;
    }

    async start() {
        if (this.isStarted || this.isResolved) return;
        if (!this.hasModule()) return;
        if (!(await this.canStart())) return;
        this.#isStarted = true;
        this.preFunction();
        try {
            this.#resolveCode = await this.programFunction();
        } catch (e) {
            this.#resolveCode = e;
        }
        this.postFunction();
    }
}
exports.Action = Action;

class SimpleAction extends Action {
    constructor(f, module=null) {
        super();

        this.programFunction = f;

        if (module instanceof ActionModule) module.queueAction(this);
    }
}
exports.SimpleAction = SimpleAction;

class ActionModule {
    #actionsQueued;
    #actionsStarted;

    constructor() {
        this.#actionsQueued = [];
        this.#actionsStarted = [];
    }

    get actionsQueued() { return [...this.#actionsQueued]; }
    get actionsStarted() { return [...this.#actionsStarted]; }

    queueAction(action) {
        if (!(action instanceof Action)) return;
        if (action.hasModule() && action.module != this) return;
        if (action.isStarted || action.isResolved) return;
        if (this.#actionsQueued.includes(action) || this.#actionsStarted.includes(action)) return;
        this.#actionsQueued.push(action);
        action.module = this;
        this.update();
    }
    dequeueAction(action) {
        if (!this.#actionsQueued.includes(action)) return;
        this.#actionsQueued.splice(this.#actionsQueued.indexOf(action), 1);
    }
    startAction(action) {
        if (!(action instanceof Action)) return;
        if (action.hasModule() && action.module != this) return;
        if (action.isStarted || action.isResolved) return;
        if (this.#actionsQueued.includes(action) || this.#actionsStarted.includes(action)) return;
        this.#actionsStarted.push(action);
        action.start()
            .then(() => {
                this.finishAction(action);
            });
    }
    finishAction(action) {
        if (!(action instanceof Action)) return;
        if (action.hasModule() && action.module != this) return;
        if (!action.isStarted || !action.isResolved) return;
        if (this.#actionsQueued.includes(action) || !this.#actionsStarted.includes(action)) return;
        this.#actionsStarted.splice(this.#actionsStarted.indexOf(action), 1);
        this.update();
    }

    update() {
        this.actionsQueued.forEach(action => {
            action.canStart()
                .then(can => {
                    if (!can) return;
                    this.dequeueAction(action);
                    this.startAction(action);
                });
        });
        this._update();
    }
    _update() {}
}
exports.ActionModule = ActionModule;

/*
class Action {
    #module;

    #isDoing;
    #isDone;
    #isError;

    constructor(module=null) {
        this.#isDoing = false;
        this.#isDone = false;
        this.#isError = false;

        if (module instanceof ActionModule) module.queueAction(this);
    }

    get module() { return this.#module; }
    set module(v) {
        if (this.hasModule()) return;
        v = (v instanceof ActionModule) ? v : null;
        this.#module = v;
    }
    hasModule() { return this.module instanceof ActionModule; }
    
    start() {
        if (!this.hasModule()) return;
        if (this.isDoing) return;
        this.isDoing = true;
        try {
            this._start();
        } catch (e) {
            this.error();
        }
    }
    finish() {
        if (!this.hasModule()) return;
        if (this.isDone) return;
        this.isDone = true;
        this.module.finishAction(this);
        try {
            this._finish();
        } catch (e) {
            this.error();
        }
        this.module.update();
    }
    error() {
        if (!this.hasModule()) return;
        if (this.isError) return;
        this.isError = true;
        try {
            this._error();
        } catch (e) {
            // wtf you already errored now u error again u stupid head
        }
        this.finish();
    }
    cancel() {
        if (!this.hasModule()) return;
        if (!this.isDoing) return this.module.dequeueAction(this);
        if (this.isDone) return;
        try {
            this._cancel();
        } catch (e) {
            this.error();
        }
        this.finish();
    }
    _start() {}
    _finish() {}
    _error() {}
    _cancel() {}

    allowStart() { return true; }
    get isDoing() { return this.#isDoing; }
    set isDoing(v) {
        if (this.isDoing) return;
        this.#isDoing = !!v;
    }
    get isDone() { return this.#isDone; }
    set isDone(v) {
        if (this.isDone) return;
        this.#isDone = !!v;
    }
    get isError() { return this.#isError; }
    set isError(v) {
        if (this.isError) return;
        this.#isError = !!v;
    }
}
exports.Action = Action;

class SimpleAction extends Action {
    #f;

    constructor(f) {
        super();

        this.f = f;
    }

    get f() { return this.#f; }
    set f(v) {
        v = (typeof(v) == "function") ? v : null;
        if (this.f == v) return;
        this.#f = v;
    }
    hasF() { return typeof(this.f) == "function"; }

    _start() {
        if (this.hasF()) this.f();
        this.finish();
    }
}
exports.SimpleAction = SimpleAction;

class ActionModule {
    #actionsQueueing;
    #actionsProgressing;

    constructor() {
        this.#actionsQueueing = [];
        this.#actionsProgressing = [];
    }

    get actionsQueueing() { return [...this.#actionsQueueing]; }
    get actionsProgressing() { return [...this.#actionsProgressing]; }
    queueAction(action) {
        if (!(action instanceof Action)) return false;
        if (action.hasModule() && action.module != this) return false;
        if (this.isActionProgressing(action)) return false;
        if (action.isDoing || action.isDone || action.isError) return false;
        if (this.isActionQueued(action)) return false;
        action.module = this;
        this.#actionsQueueing.push(action);
        this.update();
        return true;
    }
    dequeueAction(action) {
        if (!(action instanceof Action)) return false;
        if (!this.isActionQueued(action)) return false;
        this.#actionsQueueing.splice(this.#actionsQueueing.indexOf(action), 1);
        this.update();
        return true;
    }
    isActionQueued(action) {
        if (!(action instanceof Action)) return false;
        return this.#actionsQueueing.includes(action);
    }
    startAction(action) {
        if (!(action instanceof Action)) return false;
        if (action.hasModule() && action.module != this) return false;
        if (this.isActionQueued(action)) return false;
        if (action.isDoing || action.isDone || action.isError) return false;
        if (this.isActionProgressing(action)) return false;
        if (!action.allowStart()) return false;
        action.module = this;
        this.#actionsProgressing.push(action);
        action.start();
        this.update();
        return true;
    }
    finishAction(action) {
        if (!(action instanceof Action)) return false;
        if (!(action.isDoing && action.isDone)) return false;
        if (!this.isActionProgressing(action)) return false;
        this.#actionsProgressing.splice(this.#actionsProgressing.indexOf(action), 1);
        this.update();
        return true;
    }
    isActionProgressing(action) {
        if (!(action instanceof Action)) return false;
        return this.#actionsProgressing.includes(action);
    }
    cancelAction(action) {
        if (!(action instanceof Action)) return false;
        if (!(action.isDoing && !action.isDone)) return false;
        if (!this.isActionProgressing(action)) return false;
        this.action.cancel();
        return true;
    }

    update() {
        if (this.actionsQueueing.length > 0) {
            let action = this.actionsQueueing[0];
            this.dequeueAction(action);
            this.startAction(action);
        }
        this.actionsProgressing.forEach(action => this.finishAction(action));
        this._update();
    }
    _update() {}
}
exports.ActionModule = ActionModule;
*/
