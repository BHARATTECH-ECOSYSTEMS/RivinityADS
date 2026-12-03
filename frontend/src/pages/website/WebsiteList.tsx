import React, { useState, useEffect } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { ProjectSummary, WebsiteStatusMap, WebsiteTemplateSummary } from "../../types";
import {
  listWebsiteProjects,
  deleteWebsiteProject,
  listWebsiteTemplates,
} from "../../api/client";
import { TemplatePreviewModal } from "../../components/website/TemplatePreviewModal";
import { CreateWebsiteWizardModal } from "../../components/website/CreateWebsiteWizardModal";

export const WebsiteList: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const basePath = location.pathname.startsWith("/admin") ? "/admin/websites" : "/publisher/websites";

  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // Create Wizard Modal State
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [selectedTemplate, setSelectedTemplate] = useState("local-business-spotlight");

  // Templates Catalog State (Phase 2)
  const [templates, setTemplates] = useState<WebsiteTemplateSummary[]>([]);
  const [isLoadingTemplates, setIsLoadingTemplates] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<WebsiteTemplateSummary | null>(null);

  // Delete Modal State
  const [projectToDelete, setProjectToDelete] = useState<ProjectSummary | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    loadProjects();
    loadTemplates();
  }, []);

  const loadTemplates = async () => {
    setIsLoadingTemplates(true);
    try {
      const data = await listWebsiteTemplates();
      setTemplates(data);
      if (data.length > 0) {
        setSelectedTemplate((prev) => prev || data[0].id);
      }
    } catch (err: any) {
      console.error("Failed to load templates catalog:", err);
    } finally {
      setIsLoadingTemplates(false);
    }
  };

  const loadProjects = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const data = await listWebsiteProjects();
      setProjects(data);
    } catch (err: any) {
      setError(err?.response?.data?.detail || err.message || "Failed to load website projects");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteProject = async () => {
    if (!projectToDelete) return;
    setIsDeleting(true);
    try {
      await deleteWebsiteProject(projectToDelete.id);
      setProjectToDelete(null);
      await loadProjects();
    } catch (err: any) {
      setError(err?.response?.data?.detail || err.message || "Failed to delete website");
    } finally {
      setIsDeleting(false);
    }
  };

  const filteredProjects = projects.filter(
    (p) =>
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.slug.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="space-y-6" data-testid="website-list-page">
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "1rem" }}>
        <div>
          <h1 style={{ fontSize: "1.75rem", fontWeight: 700, margin: 0 }}>Website Builder</h1>
          <p style={{ margin: "0.25rem 0 0", color: "var(--text-secondary)", fontSize: "0.875rem" }}>
            Design, customize, and publish fast responsive websites with visual block editing.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => setIsCreateOpen(true)}
          data-testid="create-website-btn"
        >
          + Create Website
        </button>
      </div>

      {/* Search and Filters */}
      <div style={{ display: "flex", gap: "1rem", alignItems: "center" }}>
        <input
          type="text"
          className="form-input"
          placeholder="Search by site name or slug..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          style={{ maxWidth: "360px" }}
        />
        <span style={{ fontSize: "0.8125rem", color: "var(--text-muted)" }}>
          Showing {filteredProjects.length} of {projects.length} sites
        </span>
      </div>

      {/* Error state */}
      {error && (
        <div
          style={{
            padding: "1rem",
            borderRadius: "var(--radius-md)",
            backgroundColor: "rgba(239, 68, 68, 0.1)",
            border: "1px solid rgba(239, 68, 68, 0.3)",
            color: "var(--error)",
            fontSize: "0.875rem",
          }}
        >
          {error}
        </div>
      )}

      {/* Projects Grid / Table */}
      {isLoading ? (
        <div style={{ textAlign: "center", padding: "4rem 1rem", color: "var(--text-muted)" }}>
          Loading your websites...
        </div>
      ) : filteredProjects.length === 0 ? (
        <div
          className="card"
          style={{
            textAlign: "center",
            padding: "4rem 2rem",
            color: "var(--text-muted)",
          }}
          data-testid="website-empty-state"
        >
          <div style={{ fontSize: "2.5rem", marginBottom: "0.75rem" }}>🌐</div>
          <h3 style={{ fontSize: "1.125rem", fontWeight: 700, color: "var(--text-primary)", margin: "0 0 0.5rem" }}>
            {projects.length === 0 ? "No websites created yet" : "No matching websites found"}
          </h3>
          <p style={{ margin: "0 auto 1.5rem", maxWidth: "420px", fontSize: "0.875rem", lineHeight: 1.5 }}>
            {projects.length === 0
              ? "Start building your brand or publisher property with visual block customization and instant subdomain hosting."
              : "Try adjusting your search query to locate your website."}
          </p>
          {projects.length === 0 && (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setIsCreateOpen(true)}
            >
              Build Your First Website
            </button>
          )}
        </div>
      ) : (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))",
            gap: "1.25rem",
          }}
          data-testid="website-cards-grid"
        >
          {filteredProjects.map((p) => {
            const isPublished = p.status === 1;
            const updatedDate = new Date(p.updated_at).toLocaleDateString();

            return (
              <div
                key={p.id}
                className="card"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  transition: "transform 0.15s ease, box-shadow 0.15s ease",
                  padding: "1.25rem",
                }}
                data-testid={`website-card-${p.id}`}
              >
                <div>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: "0.5rem" }}>
                    <span
                      className={`wb-badge ${isPublished ? "wb-badge-published" : "wb-badge-draft"}`}
                    >
                      {(WebsiteStatusMap[p.status] || "draft").toUpperCase()}
                    </span>
                    <span style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                      Updated {updatedDate}
                    </span>
                  </div>

                  <h3 style={{ fontSize: "1.125rem", fontWeight: 700, margin: "0 0 0.25rem" }}>
                    {p.name}
                  </h3>

                  <div style={{ fontSize: "0.8125rem", color: "var(--text-muted)", marginBottom: "0.75rem" }}>
                    Subdomain: <code style={{ color: "var(--primary)" }}>{p.slug}</code>
                  </div>

                  {isPublished && p.published_url && (
                    <div style={{ fontSize: "0.75rem", marginBottom: "0.75rem" }}>
                      <a
                        href={p.published_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{ color: "var(--success)", textDecoration: "underline", display: "inline-flex", alignItems: "center", gap: "0.25rem" }}
                      >
                        Visit Live Site ↗
                      </a>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderTop: "1px solid var(--border)",
                    paddingTop: "0.875rem",
                    marginTop: "1rem",
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setProjectToDelete(p)}
                    style={{ fontSize: "0.75rem", color: "var(--error)", padding: "0.3rem 0.6rem" }}
                    data-testid={`delete-website-btn-${p.id}`}
                  >
                    Delete
                  </button>

                  <Link
                    to={`${basePath}/${p.id}`}
                    className="btn btn-primary btn-sm"
                    style={{ fontSize: "0.8125rem", textDecoration: "none" }}
                    data-testid={`open-editor-btn-${p.id}`}
                  >
                    Open Editor →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Website Business Profile Wizard Modal */}
      <CreateWebsiteWizardModal
        isOpen={isCreateOpen}
        templates={templates}
        isLoadingTemplates={isLoadingTemplates}
        selectedTemplate={selectedTemplate}
        onSelectTemplate={setSelectedTemplate}
        onPreviewTemplate={(tmpl) => setPreviewTemplate(tmpl)}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(created) => {
          setIsCreateOpen(false);
          navigate(`${basePath}/${created.id}`);
        }}
      />

      {/* Delete Confirmation Modal */}
      {projectToDelete && (
        <div
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 1000,
            backgroundColor: "rgba(0, 0, 0, 0.5)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: "1rem",
            backdropFilter: "blur(2px)",
          }}
          data-testid="delete-project-modal"
        >
          <div
            className="card"
            style={{
              width: "100%",
              maxWidth: "480px",
              padding: "1.5rem",
              boxShadow: "0 20px 25px -5px rgba(0, 0, 0, 0.2)",
            }}
          >
            <h3 style={{ fontSize: "1.125rem", fontWeight: 700, margin: "0 0 0.5rem", color: "var(--error)" }}>
              Delete Website Project
            </h3>
            <p style={{ fontSize: "0.875rem", color: "var(--text-secondary)", lineHeight: 1.5, margin: "0 0 1.25rem" }}>
              Are you sure you want to delete <strong>{projectToDelete.name}</strong> (<code>{projectToDelete.slug}</code>)?
              This will archive the project and take any published pages offline.
            </p>
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem" }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setProjectToDelete(null)}
                disabled={isDeleting}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleDeleteProject}
                disabled={isDeleting}
                style={{ background: "var(--error)", borderColor: "var(--error)" }}
                data-testid="confirm-delete-project-btn"
              >
                {isDeleting ? "Deleting..." : "Confirm Delete"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Template Preview Modal (Phase 2) */}
      <TemplatePreviewModal
        isOpen={previewTemplate !== null}
        templateSummary={previewTemplate}
        onClose={() => setPreviewTemplate(null)}
        onSelectTemplate={(id) => setSelectedTemplate(id)}
      />
    </div>
  );
};
