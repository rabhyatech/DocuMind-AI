import threading

_lock = threading.Lock()
_jobs: dict[str, dict[str, object]] = {}


def set_progress(key: str, message: str, current: int = 0, total: int = 0) -> None:
    with _lock:
        _jobs[key] = {"message": message, "current": current, "total": total, "done": False}


def finish_progress(key: str, message: str = "") -> None:
    with _lock:
        current = _jobs.get(key, {"current": 0, "total": 0})
        _jobs[key] = {
            "message": message or str(current.get("message") or ""),
            "current": current.get("current") or 0,
            "total": current.get("total") or 0,
            "done": True,
        }


def get_progress(key: str) -> dict[str, object]:
    with _lock:
        job = _jobs.get(key)
        if job is None:
            return {"message": "", "current": 0, "total": 0, "done": True}
        return dict(job)


def compare_key(left_id: str, right_id: str) -> str:
    return f"compare:{left_id}:{right_id}"


def summary_key(document_id: str) -> str:
    return f"summary:{document_id}"
