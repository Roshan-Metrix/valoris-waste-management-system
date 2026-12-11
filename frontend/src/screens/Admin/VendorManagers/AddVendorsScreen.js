import React, { useState, useEffect, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  ScrollView,
  Animated,
  KeyboardAvoidingView,
  Platform,
} from "react-native";
import { ActivityIndicator } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";
import api from "../../../api/api";
import Alert from "../../../Components/Alert";
import { generatePassword } from "../../../lib/generatePassword";

export default function AddVendorsScreen({ navigation }) {
  const [alertVisible, setAlertVisible] = useState(false);
  const [alertMessage, setAlertMessage] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [vendorLocation, setVendorLocation] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [loading, setLoading] = useState(false);

  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    setPassword(generatePassword());
  }, []);

  // Blink animation
  const blink = () => {
    Animated.sequence([
      Animated.timing(fadeAnim, {
        toValue: 0.2,
        duration: 120,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 120,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const copyPassword = async () => {
    await Clipboard.setStringAsync(password);
    blink();
    setAlertMessage("Password copied to clipboard");
    setAlertVisible(true);
  };

  // Directly create vendor (no admin verification)
  const handleCreate = async () => {
    if (!name || !email || !vendorLocation || !contactNumber) {
      setAlertMessage("Please fill all fields");
      setAlertVisible(true);
      return;
    }

    try {
      setLoading(true);

      const registerRes = await api.post("/vendor/register", {
        name,
        email,
        password,
        vendorLocation,
        contactNumber,
      });

      if (!registerRes.data.success) {
        setAlertMessage(registerRes.data.message || "Something went wrong");
        setAlertVisible(true);
        return;
      }

      setAlertMessage("Vendor created successfully!");
      setAlertVisible(true);

      // Reset fields
      setName("");
      setEmail("");
      setPassword(generatePassword());
      setContactNumber("");
      setVendorLocation("");
    } catch (err) {
      console.log("Create Vendor Error:", err);
      setAlertMessage("Something went wrong!");
      setAlertVisible(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={5}
    >
      <View style={styles.container}>
        {/* HEADER */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <MaterialIcons name="arrow-back" size={26} color="#2563eb" />
          </TouchableOpacity>

          <Text style={styles.headerTitle}>Add Vendor</Text>
          <View style={{ width: 26 }} />
        </View>

        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
        >
          {/* Icon */}
          <View style={styles.iconCircle}>
            <MaterialIcons name="person-add" size={50} color="#2563eb" />
          </View>

          <Text style={styles.title}>Create New Vendor</Text>

          <View style={styles.form}>
            {/* NAME */}
            <View style={styles.inputWrapper}>
              <MaterialIcons name="person" size={20} color="#2563eb" />
              <TextInput
                style={styles.inputField}
                placeholder="Vendor Name"
                placeholderTextColor="#7e7c7c"
                value={name}
                onChangeText={setName}
              />
            </View>

            {/* EMAIL */}
            <View style={styles.inputWrapper}>
              <MaterialIcons name="email" size={20} color="#2563eb" />
              <TextInput
                style={styles.inputField}
                placeholder="Vendor Email"
                placeholderTextColor="#7e7c7c"
                value={email}
                keyboardType="email-address"
                onChangeText={setEmail}
              />
            </View>

            {/* LOCATION */}
            <View style={styles.inputWrapper}>
              <MaterialIcons name="location-on" size={20} color="#2563eb" />
              <TextInput
                style={styles.inputField}
                placeholder="Vendor Location"
                placeholderTextColor="#7e7c7c"
                value={vendorLocation}
                onChangeText={setVendorLocation}
              />
            </View>

            {/* CONTACT NUMBER */}
            <View style={styles.inputWrapper}>
              <MaterialIcons name="phone" size={20} color="#2563eb" />
              <TextInput
                style={styles.inputField}
                placeholder="Contact Number"
                placeholderTextColor="#7e7c7c"
                value={contactNumber}
                keyboardType="phone-pad"
                onChangeText={setContactNumber}
                maxLength={10}
              />
            </View>

            {/* PASSWORD BOX */}
            <View style={styles.passwordBox}>
              <MaterialIcons name="lock" size={24} color="#2563eb" />

              <TouchableOpacity onPress={copyPassword} style={{ flex: 1 }}>
                <Animated.Text
                  style={[styles.passwordText, { opacity: fadeAnim }]}
                >
                  {password}
                </Animated.Text>
              </TouchableOpacity>

              <TouchableOpacity onPress={() => setPassword(generatePassword())}>
                <MaterialIcons name="refresh" size={26} color="#2563eb" />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.createBtn, { marginTop: 13, opacity: loading ? 0.7 : 1 }]}
            onPress={handleCreate}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <>
                <MaterialIcons name="add" size={22} color="#fff" />
                <Text style={styles.btnText}>Create Vendor</Text>
              </>
            )}
          </TouchableOpacity>
        </ScrollView>

        <Alert
          visible={alertVisible}
          message={alertMessage}
          onClose={() => setAlertVisible(false)}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

/*  STYLES  */

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#f9fafb" },

  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 60,
    paddingBottom: 5,
    backgroundColor: "#fff",
    elevation: 3,
  },
  backButton: { padding: 4 },
  headerTitle: { fontSize: 22, fontWeight: "700", color: "#2563eb" },

  content: {
    paddingHorizontal: 20,
    paddingVertical: 20,
    alignItems: "center",
  },

  iconCircle: {
    backgroundColor: "#e0e7ff",
    padding: 20,
    borderRadius: 100,
    marginBottom: 10,
  },

  title: {
    fontSize: 18,
    fontWeight: "600",
    color: "#111",
    marginBottom: 15,
  },

  form: { width: "100%", gap: 16 },

  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#fff",
    paddingHorizontal: 12,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#cbd5e1",
    gap: 8,
  },

  inputField: {
    flex: 1,
    fontSize: 16,
    color: "#111",
  },

  passwordBox: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#2563eb",
    padding: 12,
    borderRadius: 10,
    backgroundColor: "#f8fafc",
    gap: 10,
  },

  passwordText: {
    fontSize: 18,
    fontWeight: "600",
    color: "#2563eb",
  },

  createBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#2563eb",
    paddingVertical: 14,
    borderRadius: 12,
    width: "100%",
  },
  btnText: { color: "#fff", fontSize: 17, fontWeight: "600", marginLeft: 8 },

  input: {
    backgroundColor: "#fff",
    padding: 14,
    borderWidth: 1,
    borderColor: "#d1d5db",
    borderRadius: 10,
    fontSize: 16,
  },

});
