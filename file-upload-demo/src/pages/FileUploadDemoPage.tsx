import React from "react";
import { FileUploadField } from "../components/FileUploadField";

export function FileUploadDemoPage(): React.ReactElement {
  return (
    <div className="page">
      <header className="page__header">
        <h1 className="page__title">File Upload Field</h1>
        <p className="page__sub">
          Drag &amp; drop or browse &nbsp;·&nbsp; PDF, PNG, JPG &nbsp;·&nbsp; 5 MB max
        </p>
      </header>

      <div className="card">
        <FileUploadField />
      </div>
    </div>
  );
}

export default FileUploadDemoPage;