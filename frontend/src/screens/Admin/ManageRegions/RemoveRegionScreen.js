import React, {
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  RefreshControl,
  Modal,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import api from "../../../api/api";
import Alert from "../../../Components/Alert";
import { AuthContext } from "../../../context/AuthContext";

export default function RemoveRegionScreen({ navigation, route }) {
  const { user } = useContext(AuthContext);
  const targetRegionParam = route?.params?.targetRegion;

  const [regions, setRegions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Search filter
  const [search, setSearch] = useState("");

  // Collapsible State & Modal Selection
  const [expandedState, setExpandedState] = useState(
    typeof targetRegionParam === "string"
      ? targetRegionParam
      : targetRegionParam?.state || null
  );
  const [selectedRegion, setSelectedRegion] = useState(
    targetRegionParam && typeof targetRegionParam === "object"
      ? targetRegionParam
      : null
  );
  const [modalVisible, setModalVisible] = useState(
    Boolean(targetRegionParam && typeof targetRegionParam === "object")
  );

  // Admin credentials verification
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Alert state
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (message) => {
    setAlertMessage(message);
    setAlertVisible(true);
  };

  // Autofill current logged-in admin's email if available
  useEffect(() => {
    if (user?.email && !adminEmail) {
      setAdminEmail(user.email);
    }
  }, [user, adminEmail]);

  // Sync route params if navigated with a targetRegion
  useEffect(() => {
    if (!targetRegionParam) return;
    if (typeof targetRegionParam === "string") {
      setExpandedState(targetRegionParam);
    } else if (typeof targetRegionParam === "object") {
      setExpandedState(targetRegionParam.state || null);
      setSelectedRegion(targetRegionParam);
      setAdminPassword("");
      setShowPassword(false);
      setModalVisible(true);
    }
  }, [targetRegionParam]);

  // Fetch Regions
  const fetchRegions = useCallback(
    async (isRefresh = false) => {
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

          if (targetRegionParam && typeof targetRegionParam === "string") {
            const match = normalized.find(
              (r) =>
                r.state.toLowerCase() === targetRegionParam.toLowerCase()
            );
            if (match) setExpandedState(match.state);
          }
        } else {
          showAlert(data?.message || "Failed to load regions.");
        }
      } catch (error) {
        console.log("Fetch Regions Error:", error.message);
        showAlert(
          error?.response?.data?.message || "Failed to fetch regions."
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [targetRegionParam]
  );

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

  // Filtered unique state groups based on search
  const filteredStateGroups = useMemo(() => {
    const query = search.trim().toLowerCase();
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

  const handleToggleState = (stateName) => {
    setExpandedState((prev) => (prev === stateName ? null : stateName));
  };

  // Open delete modal for a region
  const handleOpenDeleteModal = (region) => {
    setSelectedRegion(region);
    if (user?.email && !adminEmail) {
      setAdminEmail(user.email);
    }
    setAdminPassword("");
    setShowPassword(false);
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    if (deleting) return;
    setModalVisible(false);
    setSelectedRegion(null);
    setAdminPassword("");
  };

  // Delete Region Handler
  const confirmDeleteRegion = async () => {
    if (!selectedRegion) return;

    if (!adminEmail.trim()) {
      showAlert("Please enter your admin email for confirmation.");
      return;
    }

    if (!adminPassword.trim()) {
      showAlert("Please enter your admin password for verification.");
      return;
    }

    try {
      setDeleting(true);

      // 1. Verify Admin Credentials
      const verify = await api.post("/auth/login", {
        email: adminEmail.trim(),
        password: adminPassword,
      });

      if (!verify.data?.success) {
        showAlert("Admin verification failed! Check your credentials.");
        return;
      }

      // 2. Delete Region by State & Vendor ID
      const deleteUrl = selectedRegion.vendorId
        ? `/auth/admin/delete-region/${encodeURIComponent(
          selectedRegion.state
        )}/${encodeURIComponent(selectedRegion.vendorId)}`
        : `/auth/admin/delete-region/${encodeURIComponent(
          selectedRegion.state
        )}`;

      const deleteRes = await api.delete(deleteUrl);

      if (!deleteRes.data?.success) {
        showAlert(deleteRes.data?.message || "Region delete failed.");
        return;
      }

      setRegions((prev) =>
        prev.filter(
          (item) =>
            !(
              item.state === selectedRegion.state &&
              item.vendorId === selectedRegion.vendorId
            )
        )
      );

      const deletedLabel = `${selectedRegion.vendor} - ${selectedRegion.state}`;
      setModalVisible(false);
      setSelectedRegion(null);
      setAdminPassword("");
      showAlert(`${deletedLabel} deleted successfully!`);
    } catch (err) {
      const errMsg =
        err?.response?.data?.message || "Something went wrong while deleting!";
      showAlert(errMsg);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerIconBtn}
        >
          <MaterialIcons name="arrow-back" size={24} color="#1e40af" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Remove Region</Text>

        <TouchableOpacity
          onPress={() => fetchRegions(true)}
          style={styles.headerIconBtn}
          disabled={loading || refreshing}
        >
          <MaterialIcons name="refresh" size={24} color="#2563eb" />
        </TouchableOpacity>
      </View>

      {/* BODY CONTENT */}
      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#dc2626" />
          <Text style={styles.loadingText}>Loading regions...</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchRegions(true)}
              colors={["#dc2626"]}
            />
          }
        >

          {/* Summary Stats Card */}
          <View style={styles.countCard}>
            <View style={styles.countIconCircle}>
              <MaterialIcons name="location-on" size={28} color="#dc2626" />
            </View>
            <View style={styles.countInfo}>
              <Text style={styles.countLabel}>TOTAL ACTIVE REGIONS</Text>
              <Text style={styles.countNumber}>{stateGroups.length}</Text>
            </View>
          </View>

          {/* Warning Notice Banner */}
          <View style={styles.noticeBanner}>
            <MaterialIcons name="warning" size={20} color="#d97706" />
            <View style={{ flex: 1 }}>
              <Text style={styles.noticeTitle}>High Impact Action</Text>
              <Text style={styles.noticeText}>
                Deleting an operational region will permanently remove all
                associated material rate configurations and requires admin
                verification.
              </Text>
            </View>
          </View>

          {/* Search Box */}
          <View style={styles.searchBox}>
            <MaterialIcons name="search" size={22} color="#64748b" />
            <TextInput
              style={styles.searchInput}
              placeholder="Filter by state or vendor..."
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

          {/* Grouped State Cards */}
          {filteredStateGroups.length === 0 ? (
            <View style={styles.emptyStateContainer}>
              <View style={styles.emptyIconCircle}>
                <MaterialIcons
                  name={search.trim() ? "search-off" : "map"}
                  size={40}
                  color="#94a3b8"
                />
              </View>
              <Text style={styles.emptyTitle}>
                {search.trim() ? "No Matching Regions" : "No Regions Found"}
              </Text>
              <Text style={styles.emptyDesc}>
                {search.trim()
                  ? `No region matches "${search.trim()}". Try another keyword.`
                  : "No operational regions are registered."}
              </Text>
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
                  <TouchableOpacity
                    style={styles.stateHeader}
                    onPress={() => handleToggleState(group.state)}
                    activeOpacity={0.75}
                  >
                    <View style={styles.stateHeaderLeft}>
                      <View style={styles.stateIconCircle}>
                        <MaterialIcons
                          name="location-on"
                          size={22}
                          color="#dc2626"
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.stateTitle} numberOfLines={1}>
                          {group.state}
                        </Text>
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
                            {isExpanded
                              ? "Hide Vendors"
                              : "Linked Vendors"}
                          </Text>
                        </View>
                      </View>
                    </View>

                    <MaterialIcons
                      name={isExpanded ? "expand-less" : "expand-more"}
                      size={24}
                      color={isExpanded ? "#dc2626" : "#64748b"}
                    />
                  </TouchableOpacity>

                  {/* Linked Vendors under this State */}
                  {isExpanded && (
                    <View style={styles.vendorsSection}>
                      <View style={styles.vendorsSectionHeader}>
                        <MaterialIcons
                          name="business"
                          size={16}
                          color="#dc2626"
                        />
                        <Text style={styles.vendorsSectionTitle}>
                          LINKED VENDORS IN {group.state.toUpperCase()} (
                          {group.vendors.length})
                        </Text>
                      </View>

                      {group.vendors.map((region, vIdx) => (
                        <View
                          key={`${region.vendorId || region.vendor}-${region.state
                            }-${vIdx}`}
                          style={styles.vendorRowCard}
                        >
                          <View style={styles.vendorInfoLeft}>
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
                              <Text
                                style={styles.vendorStateSub}
                                numberOfLines={1}
                              >
                                {region.state}
                              </Text>
                            </View>
                          </View>

                          <TouchableOpacity
                            style={styles.removeButton}
                            onPress={() => handleOpenDeleteModal(region)}
                            activeOpacity={0.8}
                          >
                            <MaterialIcons
                              name="delete-forever"
                              size={16}
                              color="#ffffff"
                            />
                            <Text style={styles.removeText}>Remove</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              );
            })
          )}
        </ScrollView>
      )}

      {/* CREDENTIAL VERIFICATION MODAL */}
      <Modal
        visible={modalVisible}
        transparent
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContainer}>
            {/* Security Icon Badge */}
            <View style={styles.modalSecurityBadge}>
              <MaterialIcons name="security" size={30} color="#dc2626" />
            </View>

            <Text style={styles.modalTitle}>Admin Authorization</Text>
            <Text style={styles.modalSubtitle}>
              Please verify your admin credentials to authorize this action. This
              will permanently delete the region and its associated material rate
              settings.
            </Text>

            {/* Target Region Highlight Card */}
            <View style={styles.targetRegionCard}>
              <Text style={styles.targetRegionLabel}>
                TARGET CONFIGURATION TO REMOVE:
              </Text>

              <Text style={styles.targetRegionName}>
                {selectedRegion?.vendor || "Unknown Vendor"}
              </Text>

              <View style={styles.targetRegionRow}>
                <MaterialIcons name="location-on" size={15} color="#dc2626" />
                <Text style={styles.targetRegionState}>
                  State: {selectedRegion?.state}
                </Text>
              </View>
            </View>

            {/* Admin Email Input */}
            <View style={styles.inputWrapper}>
              <MaterialIcons name="email" size={20} color="#2563eb" />
              <TextInput
                placeholder="Admin Email"
                placeholderTextColor="#94a3b8"
                style={styles.input}
                value={adminEmail}
                onChangeText={setAdminEmail}
                autoCapitalize="none"
                keyboardType="email-address"
                editable={!deleting}
              />
            </View>

            {/* Admin Password Input with Visibility Toggle */}
            <View style={styles.inputWrapper}>
              <MaterialIcons name="lock" size={20} color="#2563eb" />
              <TextInput
                placeholder="Admin Password"
                placeholderTextColor="#94a3b8"
                style={styles.input}
                value={adminPassword}
                onChangeText={setAdminPassword}
                secureTextEntry={!showPassword}
                editable={!deleting}
              />
              <TouchableOpacity
                onPress={() => setShowPassword(!showPassword)}
                style={styles.eyeButton}
                disabled={deleting}
              >
                <MaterialIcons
                  name={showPassword ? "visibility-off" : "visibility"}
                  size={20}
                  color="#64748b"
                />
              </TouchableOpacity>
            </View>

            {/* Confirm Delete Button */}
            <TouchableOpacity
              style={[styles.confirmButton, deleting && { opacity: 0.7 }]}
              onPress={confirmDeleteRegion}
              disabled={deleting}
              activeOpacity={0.8}
            >
              {deleting ? (
                <>
                  <ActivityIndicator size="small" color="#ffffff" />
                  <Text style={styles.confirmText}>
                    Verifying & Deleting...
                  </Text>
                </>
              ) : (
                <>
                  <MaterialIcons
                    name="delete-forever"
                    size={20}
                    color="#ffffff"
                  />
                  <Text style={styles.confirmText}>
                    Confirm & Delete Region
                  </Text>
                </>
              )}
            </TouchableOpacity>

            {/* Cancel Button */}
            <TouchableOpacity
              onPress={handleCloseModal}
              style={styles.cancelButton}
              disabled={deleting}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* ALERT MODAL */}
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
    justifyContent: "space-between",
    alignItems: "center",
    paddingTop: 50,
    paddingBottom: 15,
    paddingHorizontal: 18,
    backgroundColor: "#ffffff",
    elevation: 4,
    shadowColor: "#1e40af",
    shadowOpacity: 0.12,
    shadowOffset: { width: 0, height: 3 },
    shadowRadius: 6,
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
    marginTop: 12,
    fontSize: 15,
    color: "#dc2626",
    fontWeight: "600",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  countCard: {
    backgroundColor: "#fff1f2",
    borderRadius: 16,
    padding: 16,
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#ffe4e6",
    marginBottom: 12,
    gap: 14,
  },
  countIconCircle: {
    backgroundColor: "#ffffff",
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: "center",
    justifyContent: "center",
    elevation: 2,
  },
  countInfo: {
    flex: 1,
  },
  countLabel: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 0.6,
    color: "#64748b",
  },
  countNumber: {
    fontSize: 24,
    fontWeight: "900",
    color: "#be123c",
    marginTop: 2,
  },
  noticeBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    gap: 10,
    marginBottom: 12,
  },
  noticeTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: "#92400e",
    marginBottom: 2,
  },
  noticeText: {
    fontSize: 12,
    color: "#92400e",
    lineHeight: 17,
    fontWeight: "500",
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#ffffff",
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    elevation: 2,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1f2937",
    marginLeft: 8,
    paddingVertical: 0,
  },
  clearSearchBtn: {
    padding: 4,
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
    borderColor: "#fda4af",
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
  stateIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: "#fff1f2",
    alignItems: "center",
    justifyContent: "center",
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
    color: "#e11d48",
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
  vendorRowCard: {
    backgroundColor: "#ffffff",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    padding: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  vendorInfoLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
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
    fontSize: 14,
    fontWeight: "700",
    color: "#0f172a",
  },
  vendorStateSub: {
    fontSize: 12,
    color: "#64748b",
    marginTop: 1,
  },
  removeButton: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#e11d48",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 10,
    gap: 5,
    elevation: 2,
  },
  removeText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 12,
  },
  emptyStateContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    backgroundColor: "#ffffff",
    borderRadius: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
  },
  emptyIconCircle: {
    backgroundColor: "#f1f5f9",
    padding: 16,
    borderRadius: 50,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
    maxWidth: 280,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15,23,42,0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalContainer: {
    width: "100%",
    maxWidth: 360,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    elevation: 8,
  },
  modalSecurityBadge: {
    backgroundColor: "#fee2e2",
    padding: 14,
    borderRadius: 35,
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#111827",
    marginBottom: 6,
    textAlign: "center",
  },
  modalSubtitle: {
    fontSize: 12,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 14,
  },
  targetRegionCard: {
    width: "100%",
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
  },
  targetRegionLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    color: "#991b1b",
    marginBottom: 3,
  },
  targetRegionName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#881337",
    marginBottom: 4,
  },
  targetRegionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  targetRegionState: {
    fontSize: 12,
    fontWeight: "600",
    color: "#991b1b",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 11,
    paddingHorizontal: 12,
    marginBottom: 12,
    width: "100%",
    height: 46,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: "#0f172a",
    marginLeft: 8,
    paddingVertical: 0,
  },
  eyeButton: {
    padding: 4,
  },
  confirmButton: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e11d48",
    width: "100%",
    paddingVertical: 13,
    borderRadius: 11,
    marginTop: 4,
    marginBottom: 10,
    gap: 6,
    elevation: 3,
  },
  confirmText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  cancelButton: {
    paddingVertical: 8,
    width: "100%",
    alignItems: "center",
  },
  cancelText: {
    color: "#64748b",
    fontWeight: "600",
    fontSize: 14,
  },
});
