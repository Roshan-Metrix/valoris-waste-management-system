import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  TextInput,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import api from "../../../api/api";
import Alert from "../../../Components/Alert";

export default function EditMaterialsRateScreen({ route, navigation }) {
  const { stateName, vendorId, vendorName: routeVendorName } = route.params;

  const [vendorName, setVendorName] = useState(routeVendorName || "");
  const [materials, setMaterials] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");

  const fetchVendorName = async () => {
    if (routeVendorName || !vendorId) return;
    try {
      const res = await api.get("/vendor/get-all-vendors");
      if (res.data?.success && Array.isArray(res.data.vendors)) {
        const matched = res.data.vendors.find((v) => v._id === vendorId);
        if (matched?.name) {
          setVendorName(matched.name);
        }
      }
    } catch (error) {
      console.log("Fetch Vendor Name Error:", error.message);
    }
  };

  const fetchMaterials = async () => {
    try {
      const { data } = await api.get(
        `/auth/get-regional-materials/${stateName}/${vendorId}`
      );

      if (data.success) {
        if (Array.isArray(data.materialDetails) && data.materialDetails.length > 0) {
          const formatted = data.materialDetails.map((item) => ({
            materialType: item.materialType || "",
            rate:
              item.rate !== undefined && item.rate !== null
                ? String(item.rate)
                : "",
            hsn: item.hsn || "",
            gst:
              item.gst !== undefined && item.gst !== null
                ? String(item.gst)
                : "",
          }));
          setMaterials(formatted);
        } else {
          const formatted = (data.materials || []).map((item) => {
            const parts = item.split(":");
            return {
              materialType: parts[0].trim(),
              rate: parts[1]?.trim() || "",
              hsn: "",
              gst: "",
            };
          });
          setMaterials(formatted);
        }
      }
    } catch (error) {
      console.log("Fetch Materials Error:", error.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVendorName();
    fetchMaterials();
  }, []);

  const handleChange = (index, field, value) => {
    const updated = [...materials];
    updated[index][field] = value;
    setMaterials(updated);
  };

  const addMaterialField = () => {
    setMaterials([...materials, { materialType: "", rate: "", hsn: "", gst: "" }]);
  };

  const handleSave = async () => {
    const nonEmptyRows = materials.filter(
      (m) =>
        m.materialType.trim() !== "" ||
        String(m.rate).trim() !== "" ||
        m.hsn.trim() !== "" ||
        String(m.gst).trim() !== ""
    );

    if (nonEmptyRows.length === 0) {
      setAlertMessage("Please add valid materials");
      setAlertVisible(true);
      return;
    }

    const hasInvalidMaterial = nonEmptyRows.some(
      (m) =>
        !m.materialType.trim() ||
        String(m.rate).trim() === "" ||
        !Number.isFinite(Number(m.rate)) ||
        Number(m.rate) < 0 ||
        !m.hsn.trim() ||
        String(m.gst).trim() === "" ||
        !Number.isFinite(Number(m.gst)) ||
        Number(m.gst) < 0 ||
        Number(m.gst) > 100
    );

    if (hasInvalidMaterial) {
      setAlertMessage(
        "Please enter valid Material Type, Rate (>= 0), HSN, and GST (0-100) for every material"
      );
      setAlertVisible(true);
      return;
    }

    if (!vendorName) {
      setAlertMessage("Vendor information is missing for this region");
      setAlertVisible(true);
      return;
    }

    const validMaterials = nonEmptyRows.map((m) => ({
      materialType: m.materialType.trim(),
      rate: Number(m.rate),
      hsn: m.hsn.trim(),
      gst: Number(m.gst),
    }));

    try {
      setSaving(true);

      const payload = {
        state: stateName,
        vendorName,
        materials: validMaterials,
      };

      const response = await api.post(
        "/auth/admin/add-materials",
        payload
      );

      if (response.data.success) {
        setAlertMessage(response.data.message);
      } else {
        setAlertMessage(response.data.message || "Update failed");
      }

      setAlertVisible(true);
    } catch (error) {
      const serverMessage =
        error?.response?.data?.message || "Server error occurred";

      setAlertMessage(serverMessage);
      setAlertVisible(true);
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <MaterialIcons name="arrow-back" size={26} color="#2563eb" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{stateName}</Text>

        <View style={{ width: 30 }} />
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#2563eb"
          style={{ marginTop: 40 }}
        />
      ) : (
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <ScrollView
            contentContainerStyle={styles.content}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            <Text style={styles.sectionTitle}>
              Material Types & Rates (per kg)
            </Text>

            {materials.map((item, index) => (
              <View key={index} style={styles.card}>
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Material Type</Text>
                  <TextInput
                    style={styles.input}
                    value={item.materialType}
                    onChangeText={(text) =>
                      handleChange(index, "materialType", text)
                    }
                    placeholder="Enter material name"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>Rate</Text>
                  <View style={styles.rateRow}>
                    <TextInput
                      style={styles.rateInput}
                      keyboardType="numeric"
                      value={String(item.rate)}
                      onChangeText={(text) =>
                        handleChange(index, "rate", text)
                      }
                      placeholder="Enter rate"
                    />
                    <Text style={styles.unit}>₹ / kg</Text>
                  </View>
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>HSN Code</Text>
                  <TextInput
                    style={styles.input}
                    value={item.hsn}
                    onChangeText={(text) =>
                      handleChange(index, "hsn", text)
                    }
                    placeholder="Enter HSN code"
                  />
                </View>

                <View style={styles.inputGroup}>
                  <Text style={styles.label}>GST (%)</Text>
                  <View style={styles.rateRow}>
                    <TextInput
                      style={styles.rateInput}
                      keyboardType="decimal-pad"
                      value={String(item.gst)}
                      onChangeText={(text) =>
                        handleChange(index, "gst", text)
                      }
                      placeholder="Enter GST (0-100)"
                    />
                    <Text style={styles.unit}>%</Text>
                  </View>
                </View>
              </View>
            ))}

            <TouchableOpacity
              style={styles.addBtn}
              onPress={addMaterialField}
            >
              <MaterialIcons name="add" size={20} color="#fff" />
              <Text style={styles.addText}>Add Material</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.saveBtn,
                saving && { opacity: 0.7 },
              ]}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.saveText}>
                  Save Changes
                </Text>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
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
  container: { flex: 1, backgroundColor: "#f1f5f9" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 15,
    backgroundColor: "#ffffff",
    elevation: 8,
  },

  headerTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: "#1e40af",
  },

  content: {
    padding: 20,
    paddingBottom: 80,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 20,
    color: "#0f172a",
  },

  card: {
    backgroundColor: "#ffffff",
    padding: 18,
    borderRadius: 14,
    marginBottom: 18,
    elevation: 4,
  },

  inputGroup: {
    marginBottom: 12,
  },

  label: {
    fontSize: 13,
    fontWeight: "600",
    color: "#475569",
    marginBottom: 6,
  },

  input: {
    backgroundColor: "#f8fafc",
    padding: 12,
    borderRadius: 8,
    fontSize: 14,
  },

  rateRow: {
    flexDirection: "row",
    alignItems: "center",
  },

  rateInput: {
    flex: 1,
    backgroundColor: "#f8fafc",
    padding: 12,
    borderRadius: 8,
    fontSize: 14,
  },

  unit: {
    marginLeft: 10,
    fontWeight: "600",
    color: "#2563eb",
  },

  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2563eb",
    padding: 12,
    borderRadius: 10,
    marginBottom: 20,
  },

  addText: {
    color: "#fff",
    fontWeight: "600",
    marginLeft: 8,
  },

  saveBtn: {
    backgroundColor: "#1e3a8a",
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: "center",
  },

  saveText: {
    color: "#fff",
    fontSize: 16,
    fontWeight: "700",
  },
});