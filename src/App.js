import React, { useState, useRef } from "react";
import {
  Send,
  Loader2,
  AlertCircle,
  BookOpen,
  Pill,
  ExternalLink,
  Upload,
  FileText,
  X,
} from "lucide-react";

export default function AntibioticAdvisor() {
  const [messages, setMessages] = useState([
    {
      role: "assistant",
      content:
        "Hello! I'm your clinical antibiotic advisor. \n\n**Getting Started:**\n1. Upload a PDF guideline/protocol (optional)\n2. Describe your clinical scenario\n3. Get evidence-based recommendations\n\nYou can upload clinical guidelines, antibiograms, or treatment protocols in PDF format. How can I assist you today?",
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [knowledgeBase, setKnowledgeBase] = useState("");
  const [uploadedFile, setUploadedFile] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const fileInputRef = useRef(null);

  // Extract text from PDF
  const extractPDFText = async (file) => {
    setIsProcessing(true);
    try {
      const arrayBuffer = await file.arrayBuffer();
      const uint8Array = new Uint8Array(arrayBuffer);

      // Simple text extraction (looks for text between stream markers)
      const text = new TextDecoder("utf-8").decode(uint8Array);

      // Extract readable text (this is a simplified approach)
      // For production, you'd want to use a library like pdf.js
      let extractedText = "";
      const textMatches = text.match(/\(([^)]+)\)/g);
      if (textMatches) {
        extractedText = textMatches
          .map((match) => match.slice(1, -1))
          .filter((t) => t.length > 3 && /[a-zA-Z]/.test(t))
          .join(" ");
      }

      // Fallback: try to extract any readable ASCII text
      if (!extractedText || extractedText.length < 100) {
        extractedText = text.replace(/[^\x20-\x7E\n]/g, "").trim();
      }

      return extractedText;
    } catch (error) {
      console.error("Error extracting PDF:", error);
      throw new Error("Failed to extract text from PDF");
    } finally {
      setIsProcessing(false);
    }
  };

  // Handle file upload
  const handleFileUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (file.type !== "application/pdf") {
      alert("Please upload a PDF file");
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      // 10MB limit
      alert("File size too large. Please upload a file smaller than 10MB");
      return;
    }

    setIsProcessing(true);
    try {
      const text = await extractPDFText(file);
      setKnowledgeBase(text);
      setUploadedFile(file.name);

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: `✅ Successfully processed "${
            file.name
          }"!\n\nI've loaded your clinical guideline. The document contains approximately ${Math.round(
            text.length / 5
          )} words of content.\n\nYou can now ask questions about antibiotic selection, and I'll reference this document along with general clinical knowledge.`,
        },
      ]);
    } catch (error) {
      alert("Error processing PDF: " + error.message);
    } finally {
      setIsProcessing(false);
    }
  };

  // Remove uploaded file
  const handleRemoveFile = () => {
    setKnowledgeBase("");
    setUploadedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    setMessages((prev) => [
      ...prev,
      {
        role: "assistant",
        content:
          "Knowledge base cleared. I'll now use general clinical guidelines only.",
      },
    ]);
  };

  // Search knowledge base for relevant content
  const searchKnowledgeBase = (query) => {
    if (!knowledgeBase) return null;

    const lowerQuery = query.toLowerCase();
    const queryTerms = lowerQuery
      .split(/\s+/)
      .filter((term) => term.length > 3);

    // Split knowledge base into sentences
    const sentences = knowledgeBase
      .split(/[.!?]+/)
      .filter((s) => s.trim().length > 20);

    // Score and rank sentences
    const scoredSentences = sentences.map((sentence) => {
      const lowerSentence = sentence.toLowerCase();
      let score = 0;

      queryTerms.forEach((term) => {
        if (lowerSentence.includes(term)) {
          score += 10;
        }
      });

      // Bonus for medical terms
      const medicalTerms = [
        "antibiotic",
        "treatment",
        "therapy",
        "dose",
        "dosage",
        "infection",
        "bacteria",
        "resistant",
        "susceptible",
      ];
      medicalTerms.forEach((term) => {
        if (lowerSentence.includes(term)) {
          score += 5;
        }
      });

      return { sentence: sentence.trim(), score };
    });

    // Get top relevant sentences
    const relevantSentences = scoredSentences
      .filter((s) => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((s) => s.sentence);

    return relevantSentences.length > 0 ? relevantSentences.join(". ") : null;
  };

  // Built-in knowledge base (fallback)
  const getBuiltInRecommendation = (query) => {
    const lowerQuery = query.toLowerCase();

    if (lowerQuery.includes("uti") || lowerQuery.includes("urinary tract")) {
      return {
        assessment: "Urinary Tract Infection",
        recommendations: [
          "Nitrofurantoin 100mg PO BID x 5-7 days (uncomplicated)",
          "TMP-SMX DS PO BID x 3 days (if local resistance <20%)",
          "Ciprofloxacin 500mg PO BID x 3 days (complicated)",
          "Ceftriaxone 1-2g IV daily (severe/pyelonephritis)",
        ],
        considerations:
          "Check local antibiogram, adjust for renal function, obtain cultures if complicated",
        searchTerm: "urinary tract infection antibiotic treatment",
      };
    }

    if (lowerQuery.includes("pneumonia")) {
      return {
        assessment: "Community-Acquired Pneumonia",
        recommendations: [
          "Amoxicillin 1g PO TID (outpatient, no comorbidities)",
          "Amoxicillin-clavulanate + Azithromycin (outpatient with comorbidities)",
          "Ceftriaxone + Azithromycin (hospitalized)",
          "Add Vancomycin for MRSA risk (severe/ICU)",
        ],
        considerations:
          "Assess severity with CURB-65/PSI, obtain blood cultures if hospitalized, consider atypical coverage",
        searchTerm: "community acquired pneumonia antibiotic",
      };
    }

    if (
      lowerQuery.includes("cellulitis") ||
      lowerQuery.includes("skin infection")
    ) {
      return {
        assessment: "Skin and Soft Tissue Infection",
        recommendations: [
          "Cephalexin 500mg PO QID (non-purulent)",
          "TMP-SMX DS PO BID (purulent/MRSA risk)",
          "Clindamycin 300-450mg PO TID (alternative)",
          "Vancomycin IV (severe/hospitalized)",
        ],
        considerations:
          "Mark borders to monitor progression, drain abscesses, consider MRSA risk factors",
        searchTerm: "cellulitis skin infection antibiotic",
      };
    }

    if (lowerQuery.includes("sepsis")) {
      return {
        assessment: "Sepsis - Empiric Broad-Spectrum",
        recommendations: [
          "Piperacillin-tazobactam 4.5g IV Q6-8H",
          "Cefepime 2g IV Q8H",
          "Add Vancomycin for MRSA coverage",
          "Meropenem for resistant organisms",
        ],
        considerations:
          "Time-critical: administer within 1 hour, obtain cultures first, source control essential, de-escalate based on cultures",
        searchTerm: "sepsis empiric antibiotic therapy",
      };
    }

    return {
      assessment: "General Clinical Query",
      recommendations: [
        "Specific infection type not clearly identified",
        "Please provide more details about the infection site, severity, and patient factors",
        "Consider uploading institutional guidelines for tailored recommendations",
      ],
      considerations: "More information needed for specific recommendations",
      searchTerm: "antibiotic guidelines",
    };
  };

  const handleSubmit = async () => {
    if (!input.trim() || loading) return;

    const userMessage = { role: "user", content: input };
    setMessages((prev) => [...prev, userMessage]);
    const currentInput = input;
    setInput("");
    setLoading(true);

    setTimeout(() => {
      // Search uploaded knowledge base first
      const kbContent = searchKnowledgeBase(currentInput);

      // Get built-in recommendation as fallback
      const builtInRec = getBuiltInRecommendation(currentInput);

      let response = "";

      if (kbContent) {
        response = `**Based on your uploaded guideline:**\n\n${kbContent}\n\n---\n\n`;
      }

      response += `**Clinical Recommendation:**\n\n`;
      response += `**Assessment:** ${builtInRec.assessment}\n\n`;
      response += `**Treatment Options:**\n`;
      builtInRec.recommendations.forEach((rec, i) => {
        response += `${i + 1}. ${rec}\n`;
      });
      response += `\n**Key Considerations:** ${builtInRec.considerations}\n`;

      // Generate PubMed link
      const pubmedUrl = `https://pubmed.ncbi.nlm.nih.gov/?term=${encodeURIComponent(
        builtInRec.searchTerm
      )}&filter=clinicaltrial`;
      response += `\n📚 **Additional Resources:** [Search PubMed Clinical Studies](${pubmedUrl})`;

      if (!kbContent) {
        response += `\n\n💡 *Tip: Upload your institutional guidelines for more specific recommendations*`;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: response,
        },
      ]);
      setLoading(false);
    }, 800);
  };

  const handleKeyDown = (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const renderMessage = (content) => {
    return content.split(/(\[.*?\]\(.*?\)|\*\*.*?\*\*)/g).map((part, i) => {
      const linkMatch = part.match(/\[(.*?)\]\((.*?)\)/);
      if (linkMatch) {
        return (
          <a
            key={i}
            href={linkMatch[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-indigo-600 hover:text-indigo-800 underline font-medium inline-flex items-center gap-1"
          >
            {linkMatch[1]}
            <ExternalLink className="w-3 h-3" />
          </a>
        );
      }

      const boldMatch = part.match(/\*\*(.*?)\*\*/);
      if (boldMatch) {
        return (
          <strong key={i} className="font-semibold text-gray-900">
            {boldMatch[1]}
          </strong>
        );
      }

      return part;
    });
  };

  return (
    <div className="flex flex-col h-screen bg-gradient-to-br from-blue-50 to-indigo-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="bg-indigo-600 p-2 rounded-lg">
                <Pill className="w-6 h-6 text-white" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900">
                  Clinical Antibiotic Advisor
                </h1>
                <p className="text-sm text-gray-600">
                  Upload guidelines & get tailored recommendations
                </p>
              </div>
            </div>

            {/* Upload button */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/pdf"
                onChange={handleFileUpload}
                className="hidden"
                disabled={isProcessing}
              />
              <button
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
                className="flex items-center gap-2 bg-indigo-100 text-indigo-700 px-4 py-2 rounded-lg hover:bg-indigo-200 transition-colors disabled:opacity-50"
              >
                <Upload className="w-4 h-4" />
                <span className="text-sm font-medium">Upload PDF</span>
              </button>
            </div>
          </div>

          {/* Uploaded file indicator */}
          {uploadedFile && (
            <div className="mt-3 flex items-center gap-2 bg-green-50 border border-green-200 rounded-lg px-3 py-2">
              <FileText className="w-4 h-4 text-green-600" />
              <span className="text-sm text-green-800 flex-1">
                {uploadedFile}
              </span>
              <button
                onClick={handleRemoveFile}
                className="text-green-600 hover:text-green-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Disclaimer */}
      <div className="bg-amber-50 border-b border-amber-200">
        <div className="max-w-4xl mx-auto px-4 py-2">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-amber-600 mt-0.5 flex-shrink-0" />
            <p className="text-xs text-amber-800">
              <strong>Clinical Decision Support Tool:</strong> This tool
              provides guidance based on uploaded documents and general
              guidelines. Always verify recommendations with local antibiograms,
              institutional protocols, and consult infectious disease
              specialists for complex cases.
            </p>
          </div>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-4xl mx-auto px-4 py-6 space-y-4">
          {messages.map((msg, idx) => (
            <div
              key={idx}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-3xl rounded-lg px-4 py-3 ${
                  msg.role === "user"
                    ? "bg-indigo-600 text-white"
                    : "bg-white text-gray-900 shadow-sm border border-gray-200"
                }`}
              >
                {msg.role === "assistant" && (
                  <div className="flex items-center gap-2 mb-2 text-indigo-600">
                    <BookOpen className="w-4 h-4" />
                    <span className="text-xs font-semibold">
                      Clinical Advisor
                    </span>
                  </div>
                )}
                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {renderMessage(msg.content)}
                </div>
              </div>
            </div>
          ))}

          {isProcessing && (
            <div className="flex justify-start">
              <div className="bg-white rounded-lg px-4 py-3 shadow-sm border border-gray-200">
                <div className="flex items-center gap-2 text-gray-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">Processing PDF document...</span>
                </div>
              </div>
            </div>
          )}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white rounded-lg px-4 py-3 shadow-sm border border-gray-200">
                <div className="flex items-center gap-2 text-gray-600">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span className="text-sm">
                    Analyzing clinical scenario...
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Input */}
      <div className="bg-white border-t border-gray-200 shadow-lg">
        <div className="max-w-4xl mx-auto px-4 py-4">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                uploadedFile
                  ? "Ask about antibiotic recommendations based on your guideline..."
                  : "Describe the infection (e.g., 'UTI', 'pneumonia', 'cellulitis')"
              }
              className="flex-1 px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-600 focus:border-transparent text-sm"
              disabled={loading || isProcessing}
            />
            <button
              onClick={handleSubmit}
              disabled={loading || !input.trim() || isProcessing}
              className="bg-indigo-600 text-white px-6 py-3 rounded-lg hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2 transition-colors"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </button>
          </div>
          <p className="text-xs text-gray-500 mt-2">
            💡{" "}
            {uploadedFile
              ? "Your uploaded guideline is active"
              : "Upload a PDF guideline for customized recommendations"}
          </p>
        </div>
      </div>
    </div>
  );
}
