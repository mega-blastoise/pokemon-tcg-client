//! An HTTP server in Rust that answers card queries through the compiled Bun worker.
use std::{process::Stdio, sync::Arc};

use axum::{
    extract::{Path, Query, State},
    http::StatusCode,
    response::{IntoResponse, Response},
    routing::get,
    Json, Router,
};
use serde::Deserialize;
use serde_json::{json, Value};
use tokio::{
    io::{AsyncBufReadExt, AsyncWriteExt, BufReader, Lines},
    process::{Child, ChildStdin, ChildStdout, Command},
    sync::Mutex,
};

/// One long-lived worker process. Requests go one at a time over its stdin and stdout.
struct Worker {
    _child: Child,
    stdin: ChildStdin,
    stdout: Lines<BufReader<ChildStdout>>,
    next_id: u64,
}

impl Worker {
    fn spawn(path: &str) -> std::io::Result<Self> {
        let mut child = Command::new(path)
            .stdin(Stdio::piped())
            .stdout(Stdio::piped())
            .kill_on_drop(true)
            .spawn()?;
        let stdin = child.stdin.take().expect("piped stdin");
        let stdout = BufReader::new(child.stdout.take().expect("piped stdout")).lines();
        Ok(Self {
            _child: child,
            stdin,
            stdout,
            next_id: 0,
        })
    }

    async fn call(&mut self, method: &str, params: Value) -> Result<Value, Value> {
        self.next_id += 1;
        let request = json!({ "id": self.next_id, "method": method, "params": params });
        let line = format!("{request}\n");
        let io_error =
            |e: std::io::Error| json!({ "code": "WORKER_FAILED", "message": e.to_string() });
        self.stdin
            .write_all(line.as_bytes())
            .await
            .map_err(io_error)?;
        let reply = self
            .stdout
            .next_line()
            .await
            .map_err(io_error)?
            .ok_or_else(|| json!({ "code": "WORKER_FAILED", "message": "worker exited" }))?;
        let mut reply: Value = serde_json::from_str(&reply)
            .map_err(|e| json!({ "code": "WORKER_FAILED", "message": e.to_string() }))?;
        match reply.get_mut("error") {
            Some(error) => Err(error.take()),
            None => Ok(reply["result"].take()),
        }
    }
}

type Shared = Arc<Mutex<Worker>>;

/// Map a worker result to an HTTP response: null is 404, INVALID_QUERY is 400.
fn respond(result: Result<Value, Value>) -> Response {
    match result {
        Ok(Value::Null) => {
            (StatusCode::NOT_FOUND, Json(json!({ "error": "not found" }))).into_response()
        }
        Ok(value) => Json(value).into_response(),
        Err(error) if error["code"] == "INVALID_QUERY" => {
            (StatusCode::BAD_REQUEST, Json(error)).into_response()
        }
        Err(error) => (StatusCode::INTERNAL_SERVER_ERROR, Json(error)).into_response(),
    }
}

async fn card(State(worker): State<Shared>, Path(id): Path<String>) -> Response {
    respond(worker.lock().await.call("cards.get", json!([id])).await)
}

#[derive(Deserialize)]
struct Search {
    name: Option<String>,
    text: Option<String>,
    limit: Option<u32>,
}

async fn search(State(worker): State<Shared>, Query(q): Query<Search>) -> Response {
    let mut query = json!({ "limit": q.limit.unwrap_or(20) });
    if let Some(name) = q.name {
        query["name"] = json!(name);
    }
    if let Some(text) = q.text {
        query["text"] = json!(text);
    }
    respond(
        worker
            .lock()
            .await
            .call("cards.search", json!([query]))
            .await,
    )
}

#[tokio::main]
async fn main() -> std::io::Result<()> {
    let path = std::env::var("TCG_WORKER").unwrap_or_else(|_| "./worker/tcg-worker".into());
    let worker = Arc::new(Mutex::new(Worker::spawn(&path)?));

    let snapshot = worker.lock().await.call("snapshot", json!([])).await;
    println!("worker ready: {snapshot:?}");

    let app = Router::new()
        .route("/cards/{id}", get(card))
        .route("/cards", get(search))
        .with_state(worker);
    let listener = tokio::net::TcpListener::bind("127.0.0.1:3000").await?;
    println!("listening on http://127.0.0.1:3000");
    axum::serve(listener, app).await
}
