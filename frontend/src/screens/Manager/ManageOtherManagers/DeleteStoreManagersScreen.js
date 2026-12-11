import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  FlatList,
  TouchableOpacity,
  TextInput,
  Modal,
  RefreshControl,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import api from "../../../api/api";
import colors from "../../../colors";
import Alert from "../../../Components/Alert";

export default function DeleteStoreManagersScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [managers, setManagers] = useState([]);
  const [storeId, setStoreId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Confirmation modal state
  const [selectedManager, setSelectedManager] = useState(null);
  const [modalVisible, setModalVisible] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Alert state
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");

  const showAlert = (message) => {
    setAlertMessage(message);
    setAlertVisible(true);
  };

  const loadManagers = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }

      const storedId = await AsyncStorage.getItem("storeId");
      if (storedId) {
        setStoreId(storedId);
      }

      if (!storedId) {
        setManagers([]);
        showAlert("Store ID not found. Please log in again.");
        return;
      }

      const res = await api.get(
        `/auth/store/get-store-managers/${encodeURIComponent(storedId)}`
      );

      if (res.data?.success && Array.isArray(res.data.managers)) {
        setManagers(res.data.managers);
      } else {
        setManagers([]);
      }
    } catch (error) {
      console.log("Fetch Managers Error:", error.message);
      showAlert(
        error?.response?.data?.message || "Failed to load store managers."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadManagers();
  }, [loadManagers]);

  const filteredManagers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return managers;

    return managers.filter(
      (m) =>
        m.name?.toLowerCase().includes(q) ||
        m.email?.toLowerCase().includes(q) ||
        m.storeName?.toLowerCase().includes(q)
    );
  }, [searchQuery, managers]);

  const handleOpenDeleteModal = (manager) => {
    setSelectedManager(manager);
    setModalVisible(true);
  };

  const handleCloseModal = () => {
    if (deleting) return;
    setModalVisible(false);
    setSelectedManager(null);
  };

  const handleConfirmDelete = async () => {
    if (!selectedManager?._id) return;

    const targetStoreId = selectedManager.storeId || storeId;
    if (!targetStoreId) {
      showAlert("Store ID is missing.");
      return;
    }

    try {
      setDeleting(true);

      const res = await api.delete(
        `/auth/store/delete-store-manager/${encodeURIComponent(
          targetStoreId
        )}/${encodeURIComponent(selectedManager._id)}`
      );

      if (!res.data?.success) {
        showAlert(res.data?.message || "Failed to delete manager.");
        return;
      }

      const deletedName = selectedManager.name || "Manager";
      setManagers((prev) => prev.filter((m) => m._id !== selectedManager._id));
      setModalVisible(false);
      setSelectedManager(null);
      showAlert(res.data?.message || `${deletedName} deleted successfully!`);
    } catch (error) {
      console.log("Delete Manager Error:", error.message);
      showAlert(
        error?.response?.data?.message ||
          "Something went wrong while deleting manager."
      );
    } finally {
      setDeleting(false);
    }
  };

  const renderManager = ({ item }) => (
    <View style={styles.card}>
      <View style={styles.cardRow}>
        <View style={styles.avatarCircle}>
          <Ionicons
            name="person-circle-outline"
            size={34}
            color={colors.primary}
          />
        </View>

        <View style={styles.managerInfo}>
          <Text style={styles.name}>
            {item.name || "Unnamed Manager"}
          </Text>

          <View style={styles.emailRow}>
            <Ionicons
              name="mail-outline"
              size={14}
              color="#64748b"
              style={styles.emailIcon}
            />
            <Text style={styles.email}>
              {item.email || "No email"}
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={styles.deleteButton}
        onPress={() => handleOpenDeleteModal(item)}
        activeOpacity={0.85}
      >
        <Ionicons name="trash-outline" size={16} color="#ffffff" />
        <Text style={styles.deleteButtonText}>Delete Manager</Text>
      </TouchableOpacity>
    </View>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.headerIconBtn}
        >
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Delete Managers</Text>

        <TouchableOpacity
          onPress={() => loadManagers(true)}
          style={styles.headerIconBtn}
          disabled={loading || refreshing}
        >
          <Ionicons name="refresh" size={22} color={colors.primary} />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={colors.primary} />
          <Text style={styles.loadingText}>Loading store managers...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredManagers}
          keyExtractor={(item) => item._id}
          renderItem={renderManager}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => loadManagers(true)}
              colors={[colors.primary]}
            />
          }
          ListHeaderComponent={
            <View style={styles.listHeader}>
              {/* Total Count Card */}
              <View style={styles.countCard}>
                <View style={styles.countIconCircle}>
                  <Ionicons name="people-outline" size={26} color="#dc2626" />
                </View>
                <View style={styles.countInfo}>
                  <Text style={styles.countLabel}>TOTAL STORE MANAGERS</Text>
                  <Text style={styles.countNumber}>{managers.length}</Text>
                </View>
              </View>

              {/* Warning Banner */}
              <View style={styles.noticeBanner}>
                <Ionicons name="warning-outline" size={20} color="#d97706" />
                <Text style={styles.noticeText}>
                  Removing a manager permanently revokes their access to this
                  store.
                </Text>
              </View>

              {/* Search Input */}
              <View style={styles.searchBox}>
                <Ionicons name="search" size={20} color={colors.primary} />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search by name or email..."
                  placeholderTextColor="#94a3b8"
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                />
                {searchQuery.length > 0 && (
                  <TouchableOpacity onPress={() => setSearchQuery("")}>
                    <Ionicons name="close-circle" size={18} color="#94a3b8" />
                  </TouchableOpacity>
                )}
              </View>
            </View>
          }
          ListEmptyComponent={
            <View style={styles.emptyCard}>
              <View style={styles.emptyIconCircle}>
                <Ionicons name="people-outline" size={38} color="#94a3b8" />
              </View>
              <Text style={styles.emptyTitle}>
                {searchQuery.trim()
                  ? "No Matching Managers"
                  : "No Managers Found"}
              </Text>
              <Text style={styles.emptySubtitle}>
                {searchQuery.trim()
                  ? `No managers match "${searchQuery.trim()}".`
                  : "There are currently no managers assigned to this store."}
              </Text>
            </View>
          }
        />
      )}

      {/* Confirmation Modal */}
      <Modal
        transparent
        visible={modalVisible}
        animationType="fade"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalIconCircle}>
              <Ionicons name="trash-outline" size={28} color="#dc2626" />
            </View>

            <Text style={styles.modalTitle}>Delete Manager</Text>
            <Text style={styles.modalSubtitle}>
              Are you sure you want to delete this store manager? This action
              cannot be undone.
            </Text>

            <View style={styles.targetCard}>
              <Text style={styles.targetLabel}>MANAGER TO REMOVE:</Text>
              <Text style={styles.targetName}>
                {selectedManager?.name || "Unnamed Manager"}
              </Text>
              <Text style={styles.targetEmail}>
                {selectedManager?.email || ""}
              </Text>
            </View>

            <TouchableOpacity
              style={[styles.confirmBtn, deleting && { opacity: 0.7 }]}
              onPress={handleConfirmDelete}
              disabled={deleting}
              activeOpacity={0.8}
            >
              {deleting ? (
                <>
                  <ActivityIndicator size="small" color="#ffffff" />
                  <Text style={styles.confirmBtnText}>Deleting...</Text>
                </>
              ) : (
                <>
                  <Ionicons name="trash-outline" size={18} color="#ffffff" />
                  <Text style={styles.confirmBtnText}>Confirm Delete</Text>
                </>
              )}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelBtn}
              onPress={handleCloseModal}
              disabled={deleting}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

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
    color: colors.primary,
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
    color: colors.primary,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  listHeader: {
    marginBottom: 14,
  },
  countCard: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff1f2",
    borderWidth: 1,
    borderColor: "#ffe4e6",
    padding: 16,
    borderRadius: 16,
    marginBottom: 12,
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
    alignItems: "center",
    backgroundColor: "#fffbeb",
    borderWidth: 1,
    borderColor: "#fde68a",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 10,
    marginBottom: 12,
  },
  noticeText: {
    flex: 1,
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
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    elevation: 2,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: "#1e293b",
    paddingVertical: 0,
  },
  card: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: "#e2e8f0",
    elevation: 2,
    shadowColor: "#0f172a",
    shadowOpacity: 0.05,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 6,
  },
  cardRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatarCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: "#eff6ff",
    borderWidth: 1,
    borderColor: "#dbeafe",
    alignItems: "center",
    justifyContent: "center",
  },
  managerInfo: {
    flex: 1,
  },
  name: {
    fontSize: 16,
    fontWeight: "700",
    color: "#0f172a",
  },
  emailRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 5,
    marginTop: 4,
  },
  emailIcon: {
    marginTop: 2,
  },
  email: {
    fontSize: 13,
    color: "#475569",
    flex: 1,
    lineHeight: 18,
  },
  deleteButton: {
    marginTop: 14,
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#dc2626",
    paddingVertical: 11,
    paddingHorizontal: 14,
    borderRadius: 12,
    gap: 6,
    elevation: 2,
    shadowColor: "#dc2626",
    shadowOpacity: 0.18,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  deleteButtonText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 13,
  },
  emptyCard: {
    backgroundColor: "#ffffff",
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: "dashed",
    borderColor: "#cbd5e1",
    padding: 32,
    alignItems: "center",
  },
  emptyIconCircle: {
    backgroundColor: "#f1f5f9",
    padding: 16,
    borderRadius: 40,
    marginBottom: 12,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1e293b",
    marginBottom: 4,
  },
  emptySubtitle: {
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: 20,
  },
  modalContainer: {
    width: "100%",
    maxWidth: 350,
    backgroundColor: "#ffffff",
    borderRadius: 20,
    padding: 22,
    alignItems: "center",
    elevation: 8,
  },
  modalIconCircle: {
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
    fontSize: 13,
    color: "#64748b",
    textAlign: "center",
    lineHeight: 18,
    marginBottom: 14,
  },
  targetCard: {
    width: "100%",
    backgroundColor: "#fef2f2",
    borderWidth: 1,
    borderColor: "#fecaca",
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  targetLabel: {
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 0.4,
    color: "#991b1b",
    marginBottom: 3,
  },
  targetName: {
    fontSize: 16,
    fontWeight: "800",
    color: "#881337",
  },
  targetEmail: {
    fontSize: 12,
    color: "#991b1b",
    marginTop: 2,
  },
  confirmBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#e11d48",
    width: "100%",
    paddingVertical: 13,
    borderRadius: 12,
    gap: 6,
    marginBottom: 10,
    elevation: 3,
  },
  confirmBtnText: {
    color: "#ffffff",
    fontWeight: "700",
    fontSize: 14,
  },
  cancelBtn: {
    paddingVertical: 8,
    width: "100%",
    alignItems: "center",
  },
  cancelBtnText: {
    color: "#64748b",
    fontWeight: "600",
    fontSize: 14,
  },
});
