import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import {
  UploadCloud,
  FileBox,
  Trash2,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  Sliders,
  ClipboardList,
  UserCheck,
  Sparkles,
  ImagePlus,
  AlertCircle,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { getStoredToken } from '../lib/api';
import { Product3DViewer } from './Product3DViewer';

const CONDITION_OPTIONS = [
  'Exact replica of uploaded design',
  'Resize existing model',
  'Modify existing design',
  'Improve structural strength',
  'Change material',
  'Change color',
  'Add custom details',
  'Need design assistance',
  'Other requirements',
];

const STEP_LABELS = [
  { num: 1, label: 'Upload 3D Design', icon: UploadCloud },
  { num: 2, label: 'Printing Requirements', icon: Sliders },
  { num: 3, label: 'Customer Conditions', icon: ClipboardList },
  { num: 4, label: 'Order Details', icon: UserCheck },
  { num: 5, label: 'Review & Submit', icon: CheckCircle2 },
];

export const CustomPrintingStudio: React.FC = () => {
  const { user, settings, addresses, showToast, navigate } = useApp();

  const [step, setStep] = useState(1);

  // Step 1: Files
  const [modelFiles, setModelFiles] = useState<File[]>([]);
  const [activePreviewIdx, setActivePreviewIdx] = useState(0);

  // Step 2: Printing Requirements
  const [material, setMaterial] = useState('PLA');
  const [preferredColor, setPreferredColor] = useState('Black');
  const [quantity, setQuantity] = useState(1);
  const [heightMm, setHeightMm] = useState(120);
  const [widthMm, setWidthMm] = useState(100);
  const [lengthMm, setLengthMm] = useState(100);
  const [wallThicknessMm, setWallThicknessMm] = useState(2.0);
  const [layerHeightMm, setLayerHeightMm] = useState(0.16);
  const [printQuality, setPrintQuality] = useState('High Detail (0.16mm)');
  const [infillPercent, setInfillPercent] = useState(25);
  const [surfaceFinish, setSurfaceFinish] = useState('Matte Studio Smooth');
  const [specialRequirements, setSpecialRequirements] = useState('');

  // Step 3: Customer Conditions & References
  const [selectedConditions, setSelectedConditions] = useState<string[]>([
    'Exact replica of uploaded design',
  ]);
  const [description, setDescription] = useState('');
  const [referenceImages, setReferenceImages] = useState<File[]>([]);

  // Step 4: Order Details
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [preferredDeliveryDate, setPreferredDeliveryDate] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');

  // Step 5: Submission
  const [uploadProgress, setUploadProgress] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submittedCode, setSubmittedCode] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.full_name || '');
      setCustomerEmail((prev) => prev || user.email || '');
      setCustomerPhone((prev) => prev || user.phone || '');
    }
    if (addresses[0] && !deliveryAddress) {
      const a = addresses[0];
      setDeliveryAddress(`${a.line1}${a.line2 ? ', ' + a.line2 : ''}, ${a.city}, ${a.state} ${a.postal_code}`);
    }
  }, [user, addresses, deliveryAddress]);

  const supportedMaterials = settings?.supported_materials || ['PLA', 'ABS', 'PETG', 'TPU', 'Resin'];
  const availableColors = [...(settings?.available_colors || ['Black', 'White', 'Red', 'Blue', 'Yellow', 'Grey']), 'Custom Color Request'];
  const allowedExts = (settings?.supported_upload_formats || ['STL', 'OBJ', '3MF', 'STEP', 'STP']).map((f) => `.${f.toLowerCase()}`);

  const handleModelFileSelect = (files: FileList | null) => {
    if (!files) return;
    const valid: File[] = [];
    Array.from(files).forEach((f) => {
      const ext = `.${(f.name.split('.').pop() || '').toLowerCase()}`;
      if (!allowedExts.includes(ext)) {
        showToast(`Unsupported format for ${f.name}. Allowed: ${allowedExts.join(', ')}`, 'error');
        return;
      }
      if (f.size > 50 * 1024 * 1024) {
        showToast(`${f.name} exceeds 50 MB size limit.`, 'error');
        return;
      }
      valid.push(f);
    });
    if (valid.length > 0) {
      setModelFiles((prev) => [...prev, ...valid]);
      setUploadProgress(100);
    }
  };

  const removeModelFile = (idx: number) => {
    setModelFiles((prev) => prev.filter((_, i) => i !== idx));
    setActivePreviewIdx(0);
  };

  const toggleCondition = (cond: string) => {
    setSelectedConditions((prev) =>
      prev.includes(cond) ? prev.filter((c) => c !== cond) : [...prev, cond]
    );
  };

  const canProceedStep = () => {
    if (step === 1 && modelFiles.length === 0) {
      showToast('Please upload at least one 3D design file (STL, OBJ, 3MF, STEP, STP).', 'error');
      return false;
    }
    if (step === 3 && description.trim().length < 5) {
      showToast('Please describe your printing requirements.', 'error');
      return false;
    }
    if (step === 4) {
      if (!customerName.trim() || !customerEmail.trim() || !customerPhone.trim() || !deliveryAddress.trim()) {
        showToast('Please complete your name, email, phone number, and delivery address.', 'error');
        return false;
      }
    }
    return true;
  };

  const handleSubmit = async () => {
    if (modelFiles.length === 0) {
      setStep(1);
      showToast('Please attach your 3D design file.', 'error');
      return;
    }
    setSubmitting(true);
    setUploadProgress(15);

    const fd = new FormData();
    modelFiles.forEach((f) => fd.append('models', f));
    referenceImages.forEach((f) => fd.append('references', f));
    fd.append('material', material);
    fd.append('preferred_color', preferredColor);
    fd.append('quantity', String(quantity));
    fd.append('height_mm', String(heightMm));
    fd.append('width_mm', String(widthMm));
    fd.append('length_mm', String(lengthMm));
    fd.append('wall_thickness_mm', String(wallThicknessMm));
    fd.append('layer_height_mm', String(layerHeightMm));
    fd.append('print_quality', printQuality);
    fd.append('infill_percent', String(infillPercent));
    fd.append('surface_finish', surfaceFinish);
    fd.append('special_requirements', specialRequirements);
    fd.append('selected_conditions', JSON.stringify(selectedConditions));
    fd.append('description', description);
    fd.append('customer_name', customerName);
    fd.append('customer_email', customerEmail);
    fd.append('customer_phone', customerPhone);
    fd.append('delivery_address', deliveryAddress);
    fd.append('preferred_delivery_date', preferredDeliveryDate);
    fd.append('additional_notes', additionalNotes);

    try {
      const result = await new Promise<{ request_code: string }>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open('POST', '/api/custom-requests');
        const token = getStoredToken();
        if (token) xhr.setRequestHeader('Authorization', `Bearer ${token}`);
        xhr.upload.onprogress = (ev) => {
          if (ev.lengthComputable) {
            setUploadProgress(Math.round((ev.loaded / ev.total) * 100));
          }
        };
        xhr.onload = () => {
          try {
            const json = JSON.parse(xhr.responseText);
            if (xhr.status >= 200 && xhr.status < 300) {
              resolve(json);
            } else {
              reject(new Error(json.error || 'Upload failed'));
            }
          } catch {
            reject(new Error('Unexpected server response'));
          }
        };
        xhr.onerror = () => reject(new Error('Network error while uploading custom design'));
        xhr.send(fd);
      });

      setSubmittedCode(result.request_code);
      showToast(`Request ${result.request_code} submitted!`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Submission failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const resetWizard = () => {
    setSubmittedCode(null);
    setModelFiles([]);
    setReferenceImages([]);
    setDescription('');
    setStep(1);
    setUploadProgress(0);
  };

  return (
    <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 lg:py-20">
      {/* Header */}
      <div className="max-w-3xl">
        <span className="font-mono text-xs uppercase tracking-[0.28em] text-[#FF7138]">
          BESPOKE ADDITIVE MANUFACTURING STUDIO
        </span>
        <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-[#F6F5F2] sm:text-5xl">
          Have an Idea? Let&apos;s Print It.
        </h1>
        <p className="mt-3 text-base leading-relaxed text-[#A4A5AD]">
          Upload your design, define your requirements, and let our printing experts bring your idea to life.
        </p>
      </div>

      {/* Confirmation Screen */}
      {submittedCode ? (
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          className="mt-10 rounded-3xl border border-[#FF7138]/40 bg-[#191B20] p-8 text-center sm:p-12"
        >
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FF7138]/15 text-[#FF7138]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <p className="mt-5 font-mono text-xs uppercase tracking-[0.25em] text-[#FF7138]">
            CUSTOM REQUEST CONFIRMED
          </p>
          <h2 className="mt-2 font-display text-3xl font-bold text-[#F6F5F2]">
            Request ID: {submittedCode}
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sm leading-relaxed text-[#A4A5AD]">
            Your 3D design files and technical specifications are saved in our studio vault. Our lead
            print engineer will manually inspect wall thickness, material compatibility, and print time
            before sending your formal itemized quotation.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('track')}
              className="rounded-full bg-[#FF7138] px-7 py-3.5 text-xs font-bold text-[#101114]"
            >
              Track Request Status
            </button>
            {user && (
              <button
                type="button"
                onClick={() => navigate('account')}
                className="rounded-full border border-white/15 bg-[#202229] px-7 py-3.5 text-xs font-semibold text-[#F6F5F2]"
              >
                Open My Quotations
              </button>
            )}
            <button
              type="button"
              onClick={resetWizard}
              className="rounded-full border border-white/10 px-6 py-3.5 text-xs font-semibold text-[#A4A5AD] hover:text-[#F6F5F2]"
            >
              Submit Another Design
            </button>
          </div>
        </motion.div>
      ) : (
        <div className="mt-10">
          {/* Stepper Bar */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-5">
            {STEP_LABELS.map((s) => {
              const Icon = s.icon;
              const active = step === s.num;
              const done = step > s.num;
              return (
                <button
                  key={s.num}
                  type="button"
                  onClick={() => {
                    if (s.num < step) setStep(s.num);
                  }}
                  className={`flex items-center gap-2.5 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#F6F5F2]'
                      : done
                      ? 'border-white/15 bg-[#202229] text-[#E9E3D9]'
                      : 'border-white/10 bg-[#191B20] text-[#A4A5AD]'
                  }`}
                >
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                      active
                        ? 'bg-[#FF7138] text-[#101114]'
                        : done
                        ? 'bg-[#E9E3D9] text-[#101114]'
                        : 'bg-[#101114] text-[#A4A5AD]'
                    }`}
                  >
                    {s.num}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold">{s.label}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Step Body */}
          <div className="mt-6 rounded-3xl border border-white/10 bg-[#191B20] p-6 sm:p-8">
            {/* STEP 1: UPLOAD */}
            {step === 1 && (
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
                <div className="space-y-5 lg:col-span-5">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-[#F6F5F2]">
                      Step 1 — Upload Your 3D Design
                    </h2>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#A4A5AD]">
                      Supported formats: {allowedExts.map((e) => e.replace('.', '').toUpperCase()).join(', ')}. Max 50 MB per file. STL, OBJ, and 3MF render live in the interactive viewport.
                    </p>
                  </div>

                  <label
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleModelFileSelect(e.dataTransfer.files);
                    }}
                    className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-white/15 bg-[#101114] px-6 py-10 text-center transition hover:border-[#FF7138]"
                  >
                    <UploadCloud className="h-10 w-10 text-[#FF7138]" />
                    <span className="mt-3 text-sm font-semibold text-[#F6F5F2]">
                      Drop 3D model files here or click to browse
                    </span>
                    <span className="mt-1 font-mono text-[11px] text-[#A4A5AD]">
                      STL · OBJ · 3MF · STEP · STP
                    </span>
                    <input
                      type="file"
                      multiple
                      accept={allowedExts.join(',')}
                      className="hidden"
                      onChange={(e) => handleModelFileSelect(e.target.files)}
                    />
                  </label>

                  {modelFiles.length > 0 && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-mono uppercase text-[#A4A5AD]">
                          Attached Files ({modelFiles.length})
                        </span>
                        <span className="font-mono text-[#FF7138]">Ready ({uploadProgress}%)</span>
                      </div>
                      {modelFiles.map((f, idx) => (
                        <div
                          key={`${f.name}-${idx}`}
                          onClick={() => setActivePreviewIdx(idx)}
                          className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                            activePreviewIdx === idx
                              ? 'border-[#FF7138] bg-[#202229]'
                              : 'border-white/10 bg-[#101114]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <FileBox className="h-5 w-5 shrink-0 text-[#FF7138]" />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-semibold text-[#F6F5F2]">{f.name}</p>
                              <p className="font-mono text-[10px] text-[#A4A5AD]">
                                {(f.size / 1024).toFixed(1)} KB
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              removeModelFile(idx);
                            }}
                            className="p-1 text-[#A4A5AD] hover:text-red-400"
                            aria-label="Remove file"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7">
                  {modelFiles[activePreviewIdx] ? (
                    <Product3DViewer
                      modelFile={modelFiles[activePreviewIdx]}
                      colorName={preferredColor}
                      materialName={material}
                      productName={modelFiles[activePreviewIdx].name}
                      heightClass="h-[380px] sm:h-[430px]"
                    />
                  ) : (
                    <div className="flex h-[380px] sm:h-[430px] flex-col items-center justify-center rounded-2xl border border-white/10 bg-[#14161B] p-6 text-center">
                      <Sparkles className="h-8 w-8 text-[#FF7138]" />
                      <h3 className="mt-3 font-display text-lg font-bold text-[#F6F5F2]">
                        Live 3D Mesh Inspector
                      </h3>
                      <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-[#A4A5AD]">
                        Upload an STL, OBJ, or 3MF file on the left to orbit, zoom, inspect wireframes, and preview filament colors in real time.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* STEP 2: PRINTING REQUIREMENTS */}
            {step === 2 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F6F5F2]">
                    Step 2 — Printing Requirements
                  </h2>
                  <p className="mt-1 text-xs text-[#A4A5AD]">
                    Sensible studio defaults are preselected. Adjust tolerances, dimensions, and infill to match your application.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Material</label>
                    <select
                      value={material}
                      onChange={(e) => setMaterial(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    >
                      {supportedMaterials.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Preferred Color</label>
                    <select
                      value={preferredColor}
                      onChange={(e) => setPreferredColor(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    >
                      {availableColors.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Quantity</label>
                    <input
                      type="number"
                      min={1}
                      value={quantity}
                      onChange={(e) => setQuantity(Math.max(1, Number(e.target.value)))}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Height (mm)</label>
                    <input
                      type="number"
                      min={1}
                      value={heightMm}
                      onChange={(e) => setHeightMm(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Width (mm)</label>
                    <input
                      type="number"
                      min={1}
                      value={widthMm}
                      onChange={(e) => setWidthMm(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Length (mm)</label>
                    <input
                      type="number"
                      min={1}
                      value={lengthMm}
                      onChange={(e) => setLengthMm(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Desired Wall Thickness (mm)</label>
                    <input
                      type="number"
                      step="0.2"
                      min={0.8}
                      value={wallThicknessMm}
                      onChange={(e) => setWallThicknessMm(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Layer Height (mm)</label>
                    <select
                      value={layerHeightMm}
                      onChange={(e) => setLayerHeightMm(Number(e.target.value))}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    >
                      <option value={0.05}>0.05 mm (SLA Ultra Fine)</option>
                      <option value={0.12}>0.12 mm (Fine Detail)</option>
                      <option value={0.16}>0.16 mm (Studio Balanced)</option>
                      <option value={0.20}>0.20 mm (Standard Structural)</option>
                      <option value={0.28}>0.28 mm (Rapid Draft)</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Print Quality</label>
                    <select
                      value={printQuality}
                      onChange={(e) => setPrintQuality(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    >
                      <option>Ultra Precision (0.12mm)</option>
                      <option>High Detail (0.16mm)</option>
                      <option>Structural Engineering (0.20mm)</option>
                      <option>Rapid Concept Draft (0.28mm)</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-[#101114] p-4">
                    <div className="flex justify-between font-mono text-xs">
                      <span className="text-[#A4A5AD]">INFILL DENSITY</span>
                      <span className="font-bold text-[#FF7138]">{infillPercent}%</span>
                    </div>
                    <input
                      type="range"
                      min={10}
                      max={100}
                      step={5}
                      value={infillPercent}
                      onChange={(e) => setInfillPercent(Number(e.target.value))}
                      className="mt-3 w-full accent-[#FF7138]"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">Surface Finish</label>
                    <select
                      value={surfaceFinish}
                      onChange={(e) => setSurfaceFinish(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    >
                      <option>Matte Studio Smooth</option>
                      <option>Raw As-Printed Precision</option>
                      <option>Bead-Blasted Matte</option>
                      <option>Sanded & Primer Ready</option>
                      <option>UV Clear Coated (SLA)</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">
                    Special Requirements (Heat-set inserts, tolerances, threads, etc.)
                  </label>
                  <input
                    type="text"
                    value={specialRequirements}
                    onChange={(e) => setSpecialRequirements(e.target.value)}
                    placeholder="e.g. M3 brass inserts on base holes, watertight sealing..."
                    className="w-full rounded-xl border border-white/10 bg-[#101114] px-4 py-3 text-sm text-[#F6F5F2]"
                  />
                </div>
              </div>
            )}

            {/* STEP 3: CUSTOMER CONDITIONS */}
            {step === 3 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F6F5F2]">
                    Step 3 — What Exactly Do You Need?
                  </h2>
                  <p className="mt-1 text-xs text-[#A4A5AD]">
                    Select every condition that applies so our engineers understand your exact scope before quoting.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {CONDITION_OPTIONS.map((cond) => {
                    const checked = selectedConditions.includes(cond);
                    return (
                      <button
                        key={cond}
                        type="button"
                        onClick={() => toggleCondition(cond)}
                        className={`flex items-center gap-3 rounded-xl border p-3.5 text-left text-xs font-medium transition ${
                          checked
                            ? 'border-[#FF7138] bg-[#FF7138]/15 text-[#F6F5F2]'
                            : 'border-white/10 bg-[#101114] text-[#A4A5AD] hover:border-white/25'
                        }`}
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
                            checked ? 'border-[#FF7138] bg-[#FF7138] text-[#101114]' : 'border-white/30'
                          }`}
                        >
                          {checked && '✓'}
                        </span>
                        {cond}
                      </button>
                    );
                  })}
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">
                    Project Brief *
                  </label>
                  <textarea
                    rows={5}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Describe your printing requirements..."
                    className="w-full rounded-2xl border border-white/10 bg-[#101114] p-4 text-sm text-[#F6F5F2] placeholder-[#A4A5AD]/60 focus:border-[#FF7138] focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block font-mono text-[11px] uppercase text-[#A4A5AD]">
                    Reference Images (Optional)
                  </label>
                  <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-white/15 bg-[#101114] px-4 py-4 text-xs text-[#A4A5AD] hover:border-[#FF7138]">
                    <ImagePlus className="h-5 w-5 text-[#FF7138]" />
                    <span>
                      {referenceImages.length
                        ? `${referenceImages.length} reference image(s) attached`
                        : 'Attach sketches, existing part photos, or surface finish references'}
                    </span>
                    <input
                      type="file"
                      multiple
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => setReferenceImages(Array.from(e.target.files || []).slice(0, 6))}
                    />
                  </label>
                </div>
              </div>
            )}

            {/* STEP 4: ORDER DETAILS */}
            {step === 4 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F6F5F2]">Step 4 — Order Details</h2>
                  <p className="mt-1 text-xs text-[#A4A5AD]">
                    Where should our team send your formal quotation and finished prints?
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[#A4A5AD]">Customer Name *</label>
                    <input
                      required
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[#A4A5AD]">Email *</label>
                    <input
                      required
                      type="email"
                      value={customerEmail}
                      onChange={(e) => setCustomerEmail(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[#A4A5AD]">Phone Number *</label>
                    <input
                      required
                      value={customerPhone}
                      onChange={(e) => setCustomerPhone(e.target.value)}
                      placeholder="+91 ..."
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[#A4A5AD]">Delivery Address *</label>
                    <input
                      required
                      value={deliveryAddress}
                      onChange={(e) => setDeliveryAddress(e.target.value)}
                      placeholder="Full street address, city, state, PIN code"
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block font-mono text-[11px] uppercase text-[#A4A5AD]">Preferred Delivery Date</label>
                    <input
                      type="date"
                      value={preferredDeliveryDate}
                      onChange={(e) => setPreferredDeliveryDate(e.target.value)}
                      className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block font-mono text-[11px] uppercase text-[#A4A5AD]">Additional Notes</label>
                  <textarea
                    rows={3}
                    value={additionalNotes}
                    onChange={(e) => setAdditionalNotes(e.target.value)}
                    placeholder="Urgency, GST billing details, or packaging notes..."
                    className="w-full rounded-xl border border-white/10 bg-[#101114] px-3.5 py-2.5 text-sm text-[#F6F5F2]"
                  />
                </div>
              </div>
            )}

            {/* STEP 5: REVIEW & SUBMIT */}
            {step === 5 && (
              <div className="space-y-6">
                <div>
                  <h2 className="font-display text-2xl font-bold text-[#F6F5F2]">Step 5 — Review & Submit</h2>
                  <p className="mt-1 text-xs text-[#A4A5AD]">
                    Verify all uploaded files and engineering parameters before sending to the PRINTORA studio owner.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div className="rounded-2xl border border-white/10 bg-[#101114] p-5 space-y-2 text-xs">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#FF7138]">Uploaded 3D Files</p>
                    {modelFiles.map((f, i) => (
                      <p key={i} className="text-[#F6F5F2]">
                        • {f.name} ({(f.size / 1024).toFixed(1)} KB)
                      </p>
                    ))}
                    {referenceImages.length > 0 && (
                      <p className="pt-2 text-[#A4A5AD]">
                        + {referenceImages.length} reference image(s)
                      </p>
                    )}
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#101114] p-5 space-y-1.5 text-xs">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#FF7138]">Print Specification</p>
                    <p className="text-[#F6F5F2]">
                      Material: <strong>{material}</strong> · Color: <strong>{preferredColor}</strong> · Qty: <strong>{quantity}</strong>
                    </p>
                    <p className="text-[#A4A5AD]">
                      Target Dimensions: {heightMm} × {widthMm} × {lengthMm} mm · Wall: {wallThicknessMm} mm
                    </p>
                    <p className="text-[#A4A5AD]">
                      Quality: {printQuality} · Infill: {infillPercent}% · Finish: {surfaceFinish}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#101114] p-5 space-y-1.5 text-xs">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#FF7138]">Conditions & Brief</p>
                    <p className="text-[#E9E3D9]">{selectedConditions.join(', ')}</p>
                    <p className="text-[#A4A5AD]">{description}</p>
                  </div>

                  <div className="rounded-2xl border border-white/10 bg-[#101114] p-5 space-y-1.5 text-xs">
                    <p className="font-mono text-[10px] uppercase tracking-wider text-[#FF7138]">Customer & Delivery</p>
                    <p className="text-[#F6F5F2]">{customerName} · {customerPhone}</p>
                    <p className="text-[#A4A5AD]">{customerEmail}</p>
                    <p className="text-[#A4A5AD]">{deliveryAddress}</p>
                  </div>
                </div>

                <div className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>
                    <strong>Quotation Review Policy:</strong> Final pricing is never auto-guessed for complex custom parts. Our studio owner will review your geometry, material, quantity, and tolerances before issuing an itemized quotation for your approval.
                  </p>
                </div>
              </div>
            )}

            {/* Navigation Footer */}
            <div className="mt-8 flex items-center justify-between border-t border-white/10 pt-6">
              <button
                type="button"
                disabled={step === 1 || submitting}
                onClick={() => setStep((s) => Math.max(1, s - 1))}
                className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-[#202229] px-5 py-2.5 text-xs font-semibold text-[#F6F5F2] disabled:opacity-35"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back
              </button>

              {step < 5 ? (
                <button
                  type="button"
                  onClick={() => {
                    if (canProceedStep()) setStep((s) => Math.min(5, s + 1));
                  }}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FF7138] px-6 py-3 text-xs font-bold text-[#101114] hover:brightness-110"
                >
                  Continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmit}
                  className="inline-flex items-center gap-2 rounded-full bg-[#FF7138] px-7 py-3.5 text-sm font-bold text-[#101114] shadow-glow hover:brightness-110 disabled:opacity-50"
                >
                  {submitting ? `Uploading (${uploadProgress}%)...` : 'Submit Printing Request'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
