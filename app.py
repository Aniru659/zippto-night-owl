"""Start with python -m streamlit run app.py from the project directory."""
import streamlit as st
import streamlit.components.v1 as components
from backend import ROOT, DEFAULT, Engine, local_source

st.set_page_config(page_title="Night Owl · Zippto", page_icon="🌙", layout="wide",
                   initial_sidebar_state="collapsed")
st.markdown("""<style>
header[data-testid="stHeader"], footer, [data-testid="stToolbar"], #MainMenu{display:none!important}
.stMainBlockContainer,.block-container{max-width:none!important;padding:0!important}
[data-testid="stVerticalBlock"]{gap:0!important}
[data-testid="stElementContainer"]:has(.stMarkdown){display:none}
iframe[title*="nightowl"]{height:100vh!important;height:100dvh!important;display:block;border:none}
[data-testid="stCustomComponentV1"]{line-height:0}
</style>""", unsafe_allow_html=True)


@st.cache_resource(show_spinner="Opening the Zippto ledger…")
def connect():
    return Engine(local_source())


engine = connect()
ui = components.declare_component("nightowl", path=str(ROOT / "ui"))
if "reply" not in st.session_state:
    st.session_state.reply = dict(id="start", **engine.select(DEFAULT))
request = ui(study=engine.study, reply=st.session_state.reply, key="nightowl_dashboard", default=None)
# The component sends only allow-listed values. The SQL text lives on the server.
if (isinstance(request, dict) and isinstance(request.get("id"), str)
        and 1 <= len(request["id"]) <= 80 and request["id"] != st.session_state.reply["id"]):
    token = str(request.get("id", ""))[:80]
    try:
        result = engine.select(request.get("filters"))
    except ValueError:
        result = dict(error="Choose a valid city, store, week and group.")
    st.session_state.reply = dict(id=token, **result)
    st.rerun()
