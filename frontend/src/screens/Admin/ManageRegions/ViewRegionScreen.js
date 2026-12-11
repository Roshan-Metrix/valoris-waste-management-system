import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  RefreshControl,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import api from "../../../api/api";
import Alert from "../../../Components/Alert";

export default function ViewRegionScreen({ navigation }) {
  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState("");

  // Inspecting specific state & linked vendor details
  const [expandedState, setExpandedState] = useState(null);
  const [selectedVendorKey, setSelectedVendorKey] = useState(null);
  const [materialsData, setMaterialsData] = useState([]);
  const [materialsLoading, setMaterialsLoading] = useState(false);

  // Alert state
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (message) => {
    setAlertMessage(message);
    setAlertVisible(true);
  };

  // Fetch all regions
  const fetchRegions = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const { data } = await api.get("/auth/get-regions");

      if (data?.success && Array.isArray(data.regions)) {
        const normalized = data.regions.map((item, index) => {
          if (typeof item === "string") {
            return {
              _id: `reg-${index}`,
              state: item,
              vendor: "Unknown Vendor",
              vendorId: "",
            };
          }
          return {
            _id: item._id || `${item.state}-${item.vendorId || index}`,
            state: item.state || "",
            vendor: item.vendor || "Unknown Vendor",
            vendorId: item.vendorId || "",
          };
        });
        setRegions(normalized);
      } else {
        showAlert(data?.message || "Failed to load regions.");
      }
    } catch (error) {
      console.log("Fetch Regions Error:", error.message);
      showAlert(
        error?.response?.data?.message || "Failed to load operational regions."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchRegions();
  }, [fetchRegions]);

  // Group regions by unique state name
  const stateGroups = useMemo(() => {
    const grouped = new Map();

    regions.forEach((region) => {
      const stateName = region.state?.trim();
      if (!stateName) return;

      if (!grouped.has(stateName)) {
        grouped.set(stateName, []);
      }

      const existing = grouped.get(stateName);
      const isDuplicateVendor = existing.some(
        (v) =>
          (region.vendorId && v.vendorId === region.vendorId) ||
          (!region.vendorId && v.vendor === region.vendor)
      );
      if (!isDuplicateVendor) {
        existing.push({ ...region, state: stateName });
      }
    });

    return Array.from(grouped.entries())
      .map(([state, vendors]) => ({ state, vendors }))
      .sort((a, b) => a.state.localeCompare(b.state));
  }, [regions]);

  // Filtered unique state groups
  const filteredStateGroups = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return stateGroups;

    return stateGroups
      .map((group) => {
        if (group.state.toLowerCase().includes(query)) {
          return group;
        }
        const matchingVendors = group.vendors.filter((v) =>
          v.vendor?.toLowerCase().includes(query)
        );
        if (matchingVendors.length === 0) return null;
        return { ...group, vendors: matchingVendors };
      })
      .filter(Boolean);
  }, [stateGroups, search]);

  // Fetch materials when a linked vendor is inspected
  const fetchRegionalMaterials = async (stateName, vendorId) => {
    if (!stateName || !vendorId) {
      setMaterialsData([]);
      return;
    }

    try {
      setMaterialsLoading(true);
      const { data } = await api.get(
        `/auth/get-regional-materials/${encodeURIComponent(
          stateName
        )}/${encodeURIComponent(vendorId)}`
      );

      if (
        data?.success &&
        Array.isArray(data.materialDetails) &&
        data.materialDetails.length > 0
      ) {
        const parsed = data.materialDetails.map((item) => ({
          materialType: item.materialType || "",
          rate:
            item.rate !== undefined && item.rate !== null
              ? String(item.rate)
              : "-",
          hsn: item.hsn || "-",
          gst:
            item.gst !== undefined && item.gst !== null && item.gst !== ""
              ? String(item.gst)
              : "-",
        }));
        setMaterialsData(parsed);
      } else if (data?.success && Array.isArray(data.materials)) {
        const parsed = data.materials.map((item) => {
          if (typeof item === "string" && item.includes(":")) {
            const [name, rate] = item.split(":");
            return {
              materialType: name.trim(),
              rate: rate.trim(),
              hsn: "-",
              gst: "-",
            };
          }
          return {
            materialType: item.materialType || item,
            rate: item.rate !== undefined ? String(item.rate) : "-",
            hsn: item.hsn || "-",
            gst:
              item.gst !== undefined && item.gst !== null && item.gst !== ""
                ? String(item.gst)
                : "-",
          };
        });
        setMaterialsData(parsed);
      } else {
        setMaterialsData([]);
      }
    } catch (err) {
      console.log("Fetch Regional Materials Error:", err.message);
      setMaterialsData([]);
    } finally {
      setMaterialsLoading(false);
    }
  };

  const handleToggleState = (stateName) => {
    if (expandedState === stateName) {
      setExpandedState(null);
      setSelectedVendorKey(null);
      setMaterialsData([]);
    } else {
      setExpandedState(stateName);
      setSelectedVendorKey(null);
      setMaterialsData([]);
    }
  };

  const handleSelectVendor = (region) => {
    const vendorKey = `${region.state}-${region.vendorId || region.vendor}`;
    if (selectedVendorKey === vendorKey) {
      setSelectedVendorKey(null);
      setMaterialsData([]);
    } else {
      setSelectedVendorKey(vendorKey);
      setMaterialsData([]);
      fetchRegionalMaterials(region.state, region.vendorId);
    }
  };

  const navigateToEditRates = (region) => {
    navigation.navigate("EditMaterialsRateScreen", {
      stateName: region.state,
      vendorId: region.vendorId,
      vendorName: region.vendor,
    });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerIconBtn}
        >
          <MaterialIcons name="arrow-back" size={24} color="#1e40af" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>All Regions</Text>

        <TouchableOpacity
          onPress={() => fetchRegions(true)}
          style={styles.headerIconBtn}
          disabled={loading || refreshing}
        >
          <MaterialIcons name="refresh" size={24} color="#2563eb" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563eb" />
          <Text style={styles.loadingText}>Loading regions...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchRegions(true)}
              colors={["#2563eb"]}
            />
          }
        >

          {/* Total Regions Count */}
          <View style={styles.countBox}>
            <View style={styles.countIconCircle}>
              <MaterialIcons name="location-on" size={28} color="#2563eb" />
            </View>
            <View style={styles.countInfo}>
              <Text style={styles.countText}>TOTAL REGIONS</Text>
              <Text style={styles.countNumber}>{stateGroups.length}</Text>
            </View>
          </View>

          {/* Search Box */}
          <View style={styles.searchBox}>
            <MaterialIcons name="search" size={22} color="#2563eb" />
            <TextInput
              style={styles.searchInput}
              placeholder="Search by state or vendor..."
              placeholderTextColor="#94a3b8"
              value={search}
              onChangeText={setSearch}
            />
            {search.length > 0 && (
              <TouchableOpacity
                onPress={() => setSearch("")}
                style={styles.clearSearchBtn}
              >
                <MaterialIcons name="close" size={18} color="#64748b" />
              </TouchableOpacity>
            )}
          </View>

          {/* Region State Groups List */}
          {filteredStateGroups.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons name="map" size={32} color="#94a3b8" />
              </View>
              <Text style={styles.emptyTitle}>No Regions Found</Text>
              <Text style={styles.emptySubtitle}>
                {search.trim()
                  ? `No region matches "${search.trim()}". Try another search term.`
                  : "No operational regions have been registered yet."}
              </Text>
              <TouchableOpacity
                style={styles.emptyAddBtn}
                onPress={() => navigation.navigate("AddRegionScreen")}
                activeOpacity={0.8}
              >
                <MaterialIcons name="add" size={16} color="#1d4ed8" />
                <Text style={styles.emptyAddText}>Add Your First Region</Text>
              </TouchableOpacity>
            </View>
          ) : (
            filteredStateGroups.map((group) => {
              const isExpanded = expandedState === group.state;

              return (
                <View
                  key={group.state}
                  style={[
                    styles.stateCard,
                    isExpanded && styles.stateCardExpanded,
                  ]}
                >
                  {/* Unique State Header */}
                  <View style={styles.stateHeader}>
                    <TouchableOpacity
                      style={styles.stateHeaderLeft}
                      onPress={() => handleToggleState(group.state)}
                      activeOpacity={0.7}
                    >
                      <View style={styles.stateIconContainer}>
                        <MaterialIcons
                          name="location-on"
                          size={22}
                          color="#2563eb"
                        />
                      </View>
                      <View style={styles.stateHeaderInfo}>
                        <Text style={styles.stateTitle}>{group.state}</Text>
                        <View style={styles.stateMetaRow}>
                          <MaterialIcons
                            name="business"
                            size={14}
                            color="#64748b"
                          />
                          <Text style={styles.vendorCountText}>
                            {group.vendors.length}{" "}
                            {group.vendors.length === 1 ? "Vendor" : "Vendors"}
                          </Text>
                          <Text style={styles.metaDot}>•</Text>
                          <Text style={styles.toggleHintText}>
                            {isExpanded ? "Hide Vendors" : "Linked Vendors"}
                          </Text>
                        </View>
                      </View>
                    </TouchableOpacity>

                    <View style={styles.stateHeaderActions}>
                      <TouchableOpacity
                        style={styles.mappingsBtn}
                        onPress={() =>
                          navigation.navigate("ViewMaterialMappingScreen", {
                            region: group.state,
                          })
                        }
                        activeOpacity={0.75}
                      >
                        <MaterialIcons
                          name="visibility"
                          size={14}
                          color="#334155"
                        />
                        <Text style={styles.mappingsBtnText}>Mappings</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={styles.expandIconBtn}
                        onPress={() => handleToggleState(group.state)}
                        activeOpacity={0.7}
                      >
                        <MaterialIcons
                          name={isExpanded ? "expand-less" : "expand-more"}
                          size={24}
                          color={isExpanded ? "#2563eb" : "#64748b"}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>

                  {/* Linked Vendors under this State */}
                  {isExpanded && (
                    <View style={styles.vendorsSection}>
                      <View style={styles.vendorsSectionHeader}>
                        <MaterialIcons
                          name="business"
                          size={16}
                          color="#2563eb"
                        />
                        <Text style={styles.vendorsSectionTitle}>
                          LINKED VENDORS IN {group.state.toUpperCase()} (
                          {group.vendors.length})
                        </Text>
                      </View>

                      {group.vendors.map((region, vIdx) => {
                        const vendorKey = `${region.state}-${region.vendorId || region.vendor
                          }`;
                        const isVendorSelected =
                          selectedVendorKey === vendorKey;

                        return (
                          <View
                            key={`${vendorKey}-${vIdx}`}
                            style={[
                              styles.vendorCard,
                              isVendorSelected && styles.vendorCardSelected,
                            ]}
                          >
                            <View style={styles.vendorHeaderRow}>
                              <TouchableOpacity
                                style={styles.vendorInfoTap}
                                onPress={() => handleSelectVendor(region)}
                                activeOpacity={0.7}
                              >
                                <View style={styles.vendorIconBox}>
                                  <MaterialIcons
                                    name="business"
                                    size={18}
                                    color="#2563eb"
                                  />
                                </View>
                                <View style={{ flex: 1 }}>
                                  <Text
                                    style={styles.vendorName}
                                    numberOfLines={1}
                                  >
                                    {region.vendor || "Unknown Vendor"}
                                  </Text>
                                  <Text style={styles.previewHintText}>
                                    {isVendorSelected
                                      ? "Hide Rates"
                                      : "Preview Rates"}
                                  </Text>
                                </View>
                              </TouchableOpacity>

                              <View style={styles.vendorActionsRow}>
                                <TouchableOpacity
                                  style={styles.editRatesBtn}
                                  onPress={() => navigateToEditRates(region)}
                                  activeOpacity={0.8}
                                >
                                  <MaterialIcons
                                    name="edit"
                                    size={14}
                                    color="#1d4ed8"
                                  />
                                  <Text style={styles.editRatesText}>
                                    Edit Rates
                                  </Text>
                                </TouchableOpacity>

                                <TouchableOpacity
                                  style={styles.deleteVendorBtn}
                                  onPress={() =>
                                    navigation.navigate("RemoveRegionScreen", {
                                      targetRegion: region,
                                    })
                                  }
                                  activeOpacity={0.8}
                                >
                                  <MaterialIcons
                                    name="delete-forever"
                                    size={14}
                                    color="#be123c"
                                  />
                                  <Text style={styles.deleteVendorText}>
                                    Delete
                                  </Text>
                                </TouchableOpacity>
                              </View>
                            </View>

                            {/* Expanded Material Details for Selected Vendor */}
                            {isVendorSelected && (
                              <View style={styles.materialsPreviewBox}>
                                <View style={styles.materialsPreviewHeader}>
                                  <View style={styles.materialsTitleRow}>
                                    <MaterialIcons
                                      name="category"
                                      size={16}
                                      color="#2563eb"
                                    />
                                    <Text
                                      style={styles.materialsPreviewTitle}
                                      numberOfLines={2}
                                    >
                                      RATES FOR{" "}
                                      {(
                                        region.vendor || "VENDOR"
                                      ).toUpperCase()}{" "}
                                      IN {region.state.toUpperCase()}
                                    </Text>
                                  </View>

                                  <TouchableOpacity
                                    style={styles.configureLinkBtn}
                                    onPress={() => navigateToEditRates(region)}
                                    activeOpacity={0.7}
                                  >
                                    <MaterialIcons
                                      name="edit"
                                      size={13}
                                      color="#2563eb"
                                    />
                                    <Text style={styles.configureLinkText}>
                                      Configure
                                    </Text>
                                  </TouchableOpacity>
                                </View>

                                {materialsLoading ? (
                                  <View style={styles.materialsLoadingBox}>
                                    <ActivityIndicator
                                      size="small"
                                      color="#2563eb"
                                    />
                                    <Text style={styles.materialsLoadingText}>
                                      Fetching rates...
                                    </Text>
                                  </View>
                                ) : materialsData.length === 0 ? (
                                  <View style={styles.noMaterialsBox}>
                                    <Text style={styles.noMaterialsText}>
                                      No configured materials found for this
                                      vendor in this region.
                                    </Text>
                                    <TouchableOpacity
                                      onPress={() =>
                                        navigateToEditRates(region)
                                      }
                                      activeOpacity={0.7}
                                    >
                                      <Text style={styles.configureNowText}>
                                        + Configure Material Rates Now
                                      </Text>
                                    </TouchableOpacity>
                                  </View>
                                ) : (
                                  <View style={styles.materialsList}>
                                    {materialsData.map((m, mIdx) => (
                                      <View
                                        key={`${m.materialType}-${mIdx}`}
                                        style={styles.materialItemCard}
                                      >
                                        <View style={styles.materialTopRow}>
                                          <View style={styles.materialNameRow}>
                                            <View style={styles.materialDot} />
                                            <Text
                                              style={styles.materialNameText}
                                              numberOfLines={2}
                                            >
                                              {m.materialType}
                                            </Text>
                                          </View>
                                          <View style={styles.rateBadge}>
                                            <Text style={styles.rateBadgeText}>
                                              ₹ {m.rate} / kg
                                            </Text>
                                          </View>
                                        </View>

                                        <View style={styles.materialMetaRow}>
                                          <Text style={styles.materialMetaLabel}>
                                            HSN:{" "}
                                            <Text style={styles.materialMetaVal}>
                                              {m.hsn || "-"}
                                            </Text>
                                          </Text>
                                          <Text style={styles.materialMetaLabel}>
                                            GST:{" "}
                                            <Text style={styles.materialMetaVal}>
                                              {m.gst !== "-" && m.gst !== ""
                                                ? `${m.gst}%`
                                                : "-"}
                                            </Text>
                                          </Text>
                                        </View>
                                      </View>
                                    ))}
                                  </View>
                                )}
                              </View>
                            )}
                          </View>
                        );
                      })}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      <Alert
        visible={alertVisible}
        message={alertMessage}
        onClose={() => setAlertVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#f4f7fc",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 18,
    paddingTop: 50,
    paddingBottom: 15,
    backgroundColor: "#ffffff",
    shadowColor: "#1e40af",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 6,
  },
  headerIconBtn: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1e40af",
  },
  loadingContainer: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  loadingText: {
    marginTop: 10,
    fontSize: 14,
    fontWeight: "600",
    color: "#2563eb",
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    paddingBottom: 40,
  },
  countBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#eef2ff",
    borderWidth: 1,
    borderColor: "#c7d2fe",
    padding: 16,
    borderRadius: 16,
    marginBottom: 14,
    gap: 14,
  },
  countIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#ffffff",
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
  },
  countInfo: {
    flex: 1,
  },
  countText: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: "#64748b",
  },
  countNumber: {
    fontSize: 24,
    fontWeight: "900",
    color: "#1d4ed8",
    marginTop: 2,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 14,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 16,
    elevation: 2,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1e293b",
    marginLeft: 8,
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 4,
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    padding: 28,
    alignItems: "center",
  },
  emptyIconCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: "#f8fafc",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#334155",
  },
  emptySubtitle: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    marginTop: 4,
    lineHeight: 18,
  },
  emptyAddBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 14,
    backgroundColor: "#eff6ff",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
  },
  emptyAddText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1d4ed8",
  },
  stateCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    marginBottom: 12,
    elevation: 2,
    overflow: "hidden",
  },
  stateCardExpanded: {
    borderColor: "#60a5fa",
  },
  stateHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    padding: 14,
    gap: 10,
  },
  stateHeaderLeft: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 12,
  },
  stateIconContainer: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
  },
  stateHeaderInfo: {
    flex: 1,
  },
  stateTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: "#0f172a",
  },
  stateMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 4,
    marginTop: 3,
  },
  vendorCountText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#334155",
  },
  metaDot: {
    fontSize: 12,
    color: "#cbd5e1",
  },
  toggleHintText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#2563eb",
  },
  stateHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  mappingsBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#f1f5f9",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  mappingsBtnText: {
    fontSize: 11,
    fontWeight: "700",
    color: "#334155",
  },
  expandIconBtn: {
    padding: 4,
    borderRadius: 8,
  },
  vendorsSection: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    backgroundColor: "#f8fafc",
    padding: 12,
    gap: 10,
  },
  vendorsSectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  vendorsSectionTitle: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.4,
    color: "#334155",
  },
  vendorCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    overflow: "hidden",
  },
  vendorCardSelected: {
    borderColor: "#93c5fd",
  },
  vendorHeaderRow: {
    padding: 12,
    gap: 10,
  },
  vendorInfoTap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  vendorIconBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: "#eff6ff",
    alignItems: "center",
    justifyContent: "center",
  },
  vendorName: {
    fontSize: 15,
    fontWeight: "700",
    color: "#0f172a",
  },
  previewHintText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#2563eb",
    marginTop: 2,
  },
  vendorActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 8,
  },
  editRatesBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#eff6ff",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  editRatesText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1d4ed8",
  },
  deleteVendorBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "#ffe4e6",
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  deleteVendorText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#be123c",
  },
  materialsPreviewBox: {
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    backgroundColor: "#f8fafc",
    padding: 12,
  },
  materialsPreviewHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    marginBottom: 10,
  },
  materialsTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flex: 1,
  },
  materialsPreviewTitle: {
    fontSize: 11,
    fontWeight: "800",
    color: "#334155",
    flex: 1,
  },
  configureLinkBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  configureLinkText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#2563eb",
  },
  materialsLoadingBox: {
    alignItems: "center",
    paddingVertical: 16,
    gap: 6,
  },
  materialsLoadingText: {
    fontSize: 12,
    color: "#64748b",
  },
  noMaterialsBox: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 14,
    alignItems: "center",
  },
  noMaterialsText: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
  },
  configureNowText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: "700",
    color: "#2563eb",
  },
  materialsList: {
    gap: 8,
  },
  materialItemCard: {
    backgroundColor: "#ffffff",
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 10,
    gap: 8,
  },
  materialTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  materialNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flex: 1,
  },
  materialDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#3b82f6",
  },
  materialNameText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#1e293b",
    flex: 1,
  },
  rateBadge: {
    backgroundColor: "#eff6ff",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  rateBadgeText: {
    fontSize: 12,
    fontWeight: "700",
    color: "#1d4ed8",
  },
  materialMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "#f1f5f9",
    paddingTop: 6,
  },
  materialMetaLabel: {
    fontSize: 11,
    color: "#64748b",
  },
  materialMetaVal: {
    fontWeight: "700",
    color: "#334155",
  },
});
