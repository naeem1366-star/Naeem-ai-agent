using System;
using System.Collections.Generic;
using UnityEngine;

namespace EmaJunior
{
    // Typed view of unity-migration/asset-manifest.json (copied to
    // Assets/StreamingAssets). IDs are the stable ownership keys shared with
    // the web backend and must never be renamed.

    [Serializable]
    public sealed class ManifestWorld
    {
        public string room;
        public float gridStepM;
        public float edgeM;
        public float limitM;
        public int capacityResidents;
        public string coordinateConversion;
        public ManifestLandmark[] landmarks;
    }

    [Serializable]
    public sealed class ManifestLandmark
    {
        public int gridX;
        public int gridZ;
        public string nameFa;
    }

    [Serializable]
    public sealed class ManifestColor
    {
        public string id;
        public string hex;
    }

    [Serializable]
    public sealed class ManifestHalfExtents
    {
        public float x;
        public float z;
    }

    [Serializable]
    public sealed class ManifestBuilding
    {
        public string id;
        public string nameFa;
        public ManifestHalfExtents halfExtentsM;
        public string defaultColor;
        public int defaultFloors;
        public string addressableKey;
    }

    [Serializable]
    public sealed class ManifestDimensions
    {
        public float w;
        public float d;
        public float h;
    }

    [Serializable]
    public sealed class ManifestHomeItem
    {
        public string id;
        public string nameFa;
        public string category;
        public int priceCredits;
        public string assetKey;
        public ManifestDimensions dimensionsM;
        public string addressableKey;
    }

    [Serializable]
    public sealed class ManifestVehicle
    {
        public string id;
        public string nameFa;
        public string styleFa;
        public int priceCredits;
        public string defaultPaint;
        public bool free;
        public float topSpeed;
        public float acceleration;
        public float steering;
        public float braking;
        public string addressableKey;
    }

    [Serializable]
    public sealed class AssetManifest
    {
        public int schemaVersion;
        public ManifestWorld world;
        public ManifestColor[] colors;
        public ManifestBuilding[] buildings;
        public string[] challengeKinds;
        public ManifestHomeItem[] homeStoreItems;
        public ManifestVehicle[] vehicles;
        public ManifestColor[] vehicleFinishes;

        private Dictionary<string, ManifestBuilding> _buildingById;
        private Dictionary<string, Color> _colorById;

        public static AssetManifest Parse(string json)
        {
            if (string.IsNullOrWhiteSpace(json))
                return null;
            var manifest = JsonUtility.FromJson<AssetManifest>(json);
            manifest?.BuildIndex();
            return manifest;
        }

        private void BuildIndex()
        {
            _buildingById = new Dictionary<string, ManifestBuilding>();
            if (buildings != null)
                foreach (var building in buildings)
                    if (building != null && !string.IsNullOrEmpty(building.id))
                        _buildingById[building.id] = building;

            _colorById = new Dictionary<string, Color>();
            if (colors != null)
                foreach (var entry in colors)
                    if (entry != null && ColorUtility.TryParseHtmlString(entry.hex, out var color))
                        _colorById[entry.id] = color;
        }

        public bool TryGetBuilding(string kind, out ManifestBuilding building)
        {
            building = null;
            return kind != null && _buildingById != null &&
                   _buildingById.TryGetValue(kind, out building);
        }

        public Color ColorOrDefault(string colorId, Color fallback)
        {
            return colorId != null && _colorById != null &&
                   _colorById.TryGetValue(colorId, out var color)
                ? color
                : fallback;
        }

        /// <summary>
        /// Web (Three.js, right-handed, Y up) to Unity (left-handed, Y up):
        /// unity = (web.x, web.y, -web.z). Yaw is negated separately.
        /// </summary>
        public static Vector3 WebToUnity(float x, float y, float z)
        {
            return new Vector3(x, y, -z);
        }

        public static float WebYawToUnity(float yawRadians)
        {
            return -yawRadians;
        }
    }
}
