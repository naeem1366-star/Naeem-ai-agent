using System;
using System.Collections;
using System.Text;
using UnityEngine;
using UnityEngine.Networking;

namespace EmaJunior
{
    /// <summary>
    /// Thin client for the existing EMA Junior backend. The backend stays the
    /// source of truth for profile, credits, ownership, building and lessons.
    /// The city session token lives in memory only and is never persisted.
    /// Contract: unity-migration/API-CONTRACT.md
    /// </summary>
    public sealed class EmaApiClient
    {
        private readonly EmaConfig _config;
        private string _sessionToken;

        public EmaApiClient(EmaConfig config)
        {
            _config = config != null ? config : throw new ArgumentNullException(nameof(config));
        }

        public bool HasSession => !string.IsNullOrEmpty(_sessionToken);
        public InitResponse LastInit { get; private set; }

        /// <summary>
        /// Exchange a one-time, 60-second entry ticket (issued server-side)
        /// for a city session. The ticket is consumed by the server and must
        /// be dropped by the caller immediately after this call starts.
        /// </summary>
        public IEnumerator JoinWithTicket(string ticket, Action<InitResponse> onOk, Action<string> onError)
        {
            if (string.IsNullOrWhiteSpace(ticket))
            {
                onError?.Invoke("missing_ticket");
                yield break;
            }

            var body = JsonUtility.ToJson(new JoinRequest { ticket = ticket });
            yield return PostJson(_config.CityApiBaseUrl + "/join", body, null, json =>
            {
                var init = JsonUtility.FromJson<InitResponse>(json);
                if (init == null || string.IsNullOrEmpty(init.token))
                {
                    onError?.Invoke("invalid_join_response");
                    return;
                }
                _sessionToken = init.token;
                LastInit = init;
                onOk?.Invoke(init);
            }, onError);
        }

        public IEnumerator Resume(Action<InitResponse> onOk, Action<string> onError)
        {
            yield return PostJson(_config.CityApiBaseUrl + "/resume", "{}", _sessionToken, json =>
            {
                var init = JsonUtility.FromJson<InitResponse>(json);
                LastInit = init;
                onOk?.Invoke(init);
            }, onError);
        }

        public IEnumerator Logout(Action onDone)
        {
            yield return PostJson(_config.CityApiBaseUrl + "/logout", "{}", _sessionToken,
                _ => { }, _ => { });
            _sessionToken = null;
            LastInit = null;
            onDone?.Invoke();
        }

        /// <summary>City life wallet (pocket/vault), read-only display copy.</summary>
        public IEnumerator GetWallet(Action<WalletResponse> onOk, Action<string> onError)
        {
            var body = JsonUtility.ToJson(new LifeActionRequest { action = "wallet" });
            yield return PostJson(_config.CityApiBaseUrl + "/life", body, _sessionToken,
                json => onOk?.Invoke(JsonUtility.FromJson<WalletResponse>(json)), onError);
        }

        /// <summary>Home store state incl. server-side credit balance.</summary>
        public IEnumerator GetHomeStoreState(Action<HomeStoreStateResponse> onOk, Action<string> onError)
        {
            var body = JsonUtility.ToJson(new LifeActionRequest { action = "homeStoreState" });
            yield return PostJson(_config.CityApiBaseUrl + "/life", body, _sessionToken,
                json => onOk?.Invoke(JsonUtility.FromJson<HomeStoreStateResponse>(json)), onError);
        }

        public IEnumerator GetCurriculum(Action<CurriculumResponse> onOk, Action<string> onError)
        {
            var body = JsonUtility.ToJson(new AcademyRequest { action = "curriculum" });
            yield return PostJson(_config.CityApiBaseUrl + "/academy", body, _sessionToken,
                json => onOk?.Invoke(JsonUtility.FromJson<CurriculumResponse>(json)), onError);
        }

        /// <summary>Answer checking and XP award happen on the server only.</summary>
        public IEnumerator CompleteLesson(string lessonId, int answerIndex,
            Action<LessonCompleteResponse> onOk, Action<string> onError)
        {
            var request = new AcademyRequest
            {
                action = "lessonComplete",
                data = new LessonCompleteData { lessonId = lessonId, answerIndex = answerIndex }
            };
            yield return PostJson(_config.CityApiBaseUrl + "/academy",
                JsonUtility.ToJson(request), _sessionToken,
                json => onOk?.Invoke(JsonUtility.FromJson<LessonCompleteResponse>(json)), onError);
        }

        public IEnumerator Sync(PlayerPosition pos, int epoch,
            Action<SyncResponse> onOk, Action<string> onError)
        {
            var body = JsonUtility.ToJson(new SyncRequest { pos = pos, epoch = epoch });
            yield return PostJson(_config.CityApiBaseUrl + "/sync", body, _sessionToken,
                json => onOk?.Invoke(JsonUtility.FromJson<SyncResponse>(json)), onError);
        }

        private IEnumerator PostJson(string url, string jsonBody, string bearerToken,
            Action<string> onOk, Action<string> onError)
        {
            if (!_config.IsConfigured)
            {
                onError?.Invoke("client_not_configured");
                yield break;
            }

            using (var request = new UnityWebRequest(url, UnityWebRequest.kHttpVerbPOST))
            {
                request.uploadHandler = new UploadHandlerRaw(Encoding.UTF8.GetBytes(jsonBody ?? "{}"));
                request.downloadHandler = new DownloadHandlerBuffer();
                request.SetRequestHeader("Content-Type", "application/json");
                request.SetRequestHeader("apikey", _config.publishableKey);
                if (!string.IsNullOrEmpty(bearerToken))
                    request.SetRequestHeader("Authorization", "Bearer " + bearerToken);
                request.timeout = 20;

                yield return request.SendWebRequest();

                var text = request.downloadHandler != null ? request.downloadHandler.text : string.Empty;
                if (request.result == UnityWebRequest.Result.Success)
                {
                    onOk?.Invoke(text);
                    yield break;
                }

                // Server errors are JSON {"error":"..."} with a Persian,
                // displayable message for city routes. Never log tokens.
                var message = "http_" + request.responseCode;
                if (!string.IsNullOrEmpty(text))
                {
                    try
                    {
                        var parsed = JsonUtility.FromJson<ApiError>(text);
                        if (parsed != null && !string.IsNullOrEmpty(parsed.error))
                            message = parsed.error;
                    }
                    catch (Exception)
                    {
                        // keep the http code message
                    }
                }
                if (request.responseCode == 401)
                    _sessionToken = null;
                onError?.Invoke(message);
            }
        }
    }
}
