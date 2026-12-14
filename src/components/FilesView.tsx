import type { FileMeta } from "../drive/root";
import { Section, bytes } from "./ui";

/** Every file in the data root, and which of them the engine reads. */
export function FilesView({ meta, read }: { meta: Record<string, FileMeta>; read: Record<string, string> }) {
  const paths = Object.keys(meta);
  return (
    <Section title="Files in the data root" aside={<span className="muted">{paths.length} files, {Object.keys(read).length} read</span>}>
      <table className="table">
        <thead>
          <tr>
            <th scope="col">Path</th>
            <th scope="col">Size</th>
            <th scope="col">Changed</th>
            <th scope="col">Read</th>
          </tr>
        </thead>
        <tbody>
          {paths.map((p) => {
            const m = meta[p] as FileMeta;
            return (
              <tr key={p}>
                <td>
                  <code>{p}</code>
                </td>
                <td className="num">{bytes(m.size)}</td>
                <td>{m.modifiedTime ? new Date(m.modifiedTime).toLocaleString() : ""}</td>
                <td>{p in read ? "yes" : "no"}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}
