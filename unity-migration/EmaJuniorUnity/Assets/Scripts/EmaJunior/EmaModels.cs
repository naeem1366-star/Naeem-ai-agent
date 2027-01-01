using System;

namespace EmaJunior
{
    // DTOs mirror the real backend JSON (see unity-migration/API-CONTRACT.md).
    // Field names must match the wire format exactly for JsonUtility.
    // Credits, ownership and rewards are computed server-side only; these
    // models are display copies, never a source of truth.

    [Serializable]
    public sealed class ApiError
    {
        public string error;
    }

    [Serializable]
    public sealed class JoinRequest
    {
        public string ticket;
    }

    [Serializable]
    public sealed class Identity
    {
        public string firstName;
        public string lastName;
    }

    [Serializable]
    public sealed class Permissions
    {
        public bool build;
        public bool chat;
        public bool ai;
        public int life;
        public bool economy;
        public bool academy;
    }

    [Serializable]
    public sealed class PlayerLook
    {
        public string alias;
        public string actor;
        public string role;
        public int skin;
        public string hair;
        public string hairColor;
        public string accessory;
        public string outfit;
        public string tint;
        public string car;
        public string paint;
        public string toy;
    }

    [Serializable]
    public sealed class BlueprintItem
    {
        public string id;
        public string kind;
        public float x;
        public float z;
        public string color;
        public string roof;
        public int levels;
        public float scale;
        public int turn;
        public string style;
    }

    [Serializable]
    public sealed class BlueprintRule
    {
        public int seconds;
        public bool ordered;
    }

    [Serializable]
    public sealed class Blueprint
    {
        public BlueprintItem[] items;
        public BlueprintRule rule;
    }

    [Serializable]
    public sealed class Me
    {
        public int id; // resident number; plot id on the server
        public int version;
        public PlayerLook profile;
        public string name;
        public Blueprint bp;
        public bool undo;
        public bool redo;
    }

    [Serializable]
    public sealed class OnlinePlayer
    {
        public int id;
        public float x;
        public float z;
        public float y;
        public float a; // yaw, web convention; negate for Unity
        public bool car;
        public float speed;
    }

    /// <summary>Response of POST /v1/join and POST /v1/resume.</summary>
    [Serializable]
    public sealed class InitResponse
    {
        public Identity identity;
        public string token; // city session token, memory only
        public string mode;
        public long now;
        public OnlinePlayer[] players;
        public int epoch;
        public Permissions permissions;
        public Me me;
    }

    [Serializable]
    public sealed class WalletResponse
    {
        public long pocket;
        public long vault;
    }

    [Serializable]
    public sealed class HomeState
    {
        public int level;
        // rooms is a server-defined JSON object; kept out of the typed model
        // until the real interior layout is built.
    }

    [Serializable]
    public sealed class InventoryItem
    {
        public string item_key;
        public int quantity;
    }

    [Serializable]
    public sealed class HomePlacement
    {
        public string id;
        public string item_key;
        public string room_key;
        public float x;
        public float z;
        public float rotation;
    }

    /// <summary>Response of POST /v1/life {action:"homeStoreState"}.</summary>
    [Serializable]
    public sealed class HomeStoreStateResponse
    {
        public HomeState home;
        public InventoryItem[] inventory;
        public HomePlacement[] placements;
        public long balance_credits;
    }

    [Serializable]
    public sealed class Course
    {
        public string id;
        public string title;
        public string description;
        public string subject;
        public string language_code;
        public string difficulty;
    }

    [Serializable]
    public sealed class LessonProgress
    {
        public string lesson_id;
        public int attempts;
        public bool correct;
        public int xp_awarded;
        public string completed_at;
    }

    /// <summary>Response of POST /v1/academy {action:"curriculum"} (lessons
    /// content blocks are rendered by UI code and intentionally untyped).</summary>
    [Serializable]
    public sealed class CurriculumResponse
    {
        public Course[] courses;
        public LessonProgress[] progress;
    }

    [Serializable]
    public sealed class LessonCompleteData
    {
        public string lessonId;
        public int answerIndex;
    }

    [Serializable]
    public sealed class AcademyRequest
    {
        public string action;
        public LessonCompleteData data;
    }

    [Serializable]
    public sealed class LessonCompleteResponse
    {
        public bool correct;
        public bool alreadyCompleted;
        public int xpAwarded;
        public string explanation;
        public string correctAnswer;
    }

    [Serializable]
    public sealed class LifeActionRequest
    {
        public string action;
    }

    [Serializable]
    public sealed class PlayerPosition
    {
        public float x;
        public float z;
        public float y;
        public float a;
        public bool car;
        public float speed;
    }

    [Serializable]
    public sealed class SyncRequest
    {
        public PlayerPosition pos;
        public int epoch;
    }

    [Serializable]
    public sealed class SyncResponse
    {
        public long now;
        public OnlinePlayer[] players;
        public int epoch;
        public Permissions permissions;
        public Me me;
    }
}
